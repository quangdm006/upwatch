import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Test } from '@nestjs/testing';
import { EntityManager, MikroORM } from '@mikro-orm/mongodb';
import {
  DatabaseModule,
  Incident,
  Monitor,
  MonitorType,
  User,
} from '@upwatch/entities';
import { startTestMongo, type TestMongo } from '@upwatch/entities/testing';
import { WORKER_CONFIG } from '../config';
import { IncidentNotifier } from './incident-notifier.service';
import { TelegramClient, TelegramError } from './telegram.client';

jest.setTimeout(120_000);

const TOKEN = '123456:SECRET-TOKEN';

/** Fake Telegram Bot API that records requests. */
function startFakeTelegram() {
  const requests: { url: string; body: Record<string, unknown> }[] = [];
  let reply = { status: 200, body: { ok: true } as object };
  const server: Server = createServer(async (req: IncomingMessage, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    requests.push({ url: req.url ?? '', body: JSON.parse(raw) });
    res.writeHead(reply.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(reply.body));
  });
  return {
    requests,
    setReply: (status: number, body: object) => (reply = { status, body }),
    listen: () =>
      new Promise<string>((resolve) =>
        server.listen(0, '127.0.0.1', () =>
          resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`),
        ),
      ),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('IncidentNotifier', () => {
  let mongo: TestMongo;
  let orm: MikroORM;
  let em: EntityManager;
  let notifier: IncidentNotifier;
  let telegram: TelegramClient;
  const fake = startFakeTelegram();

  beforeAll(async () => {
    const apiUrl = await fake.listen();
    mongo = await startTestMongo();
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot(mongo.url)],
      providers: [
        IncidentNotifier,
        TelegramClient,
        {
          provide: WORKER_CONFIG,
          useValue: { TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_API_URL: apiUrl },
        },
      ],
    }).compile();
    await moduleRef.init();
    orm = moduleRef.get(MikroORM);
    em = moduleRef.get(EntityManager);
    notifier = moduleRef.get(IncidentNotifier);
    telegram = moduleRef.get(TelegramClient);
  });

  afterAll(async () => {
    await orm?.schema.dropSchema();
    await orm?.close(true);
    await mongo?.stop();
    await fake.close();
  });

  beforeEach(() => {
    fake.requests.length = 0;
    fake.setReply(200, { ok: true });
  });

  async function setup(telegramChatId?: string) {
    const fork = em.fork();
    const owner = fork.create(User, {
      email: `${Math.random()}@example.com`,
      passwordHash: 'x',
      statusSlug: `s-${Math.random().toString(36).slice(2)}`,
      telegramChatId,
    });
    const monitor = fork.create(Monitor, {
      owner,
      name: 'Shop',
      type: MonitorType.Http,
      url: 'https://shop.example.com',
      intervalSeconds: 60,
    });
    const incident = fork.create(Incident, {
      monitor,
      startedAt: new Date('2026-03-01T10:00:00Z'),
      cause: 'timeout after 10000 ms',
    });
    await fork.flush();
    return { monitor, incident };
  }

  it('sends the incident to the owner chat', async () => {
    const { monitor, incident } = await setup('987654321');
    await notifier.notify('opened', monitor, incident);

    expect(fake.requests).toHaveLength(1);
    expect(fake.requests[0].url).toBe(`/bot${TOKEN}/sendMessage`);
    expect(fake.requests[0].body).toMatchObject({
      chat_id: '987654321',
      parse_mode: 'HTML',
      text: expect.stringContaining('<b>Shop</b> is DOWN'),
    });
  });

  it('skips owners without a Telegram chat', async () => {
    const { monitor, incident } = await setup();
    await notifier.notify('resolved', monitor, incident);
    expect(fake.requests).toHaveLength(0);
  });

  it('never throws when Telegram fails', async () => {
    fake.setReply(400, {
      ok: false,
      description: 'Bad Request: chat not found',
    });
    const { monitor, incident } = await setup('1');
    await expect(
      notifier.notify('opened', monitor, incident),
    ).resolves.toBeUndefined();
  });

  it('keeps the bot token out of error messages', async () => {
    fake.setReply(401, { ok: false, description: `Unauthorized ${TOKEN}` });
    const error = await telegram
      .sendMessage('1', 'hi')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TelegramError);
    expect((error as Error).message).toBe(
      'Telegram API returned 401: Unauthorized ***',
    );
  });
});
