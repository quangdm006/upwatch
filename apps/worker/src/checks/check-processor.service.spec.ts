import { Test } from '@nestjs/testing';
import { EntityManager, MikroORM } from '@mikro-orm/mongodb';
import type { CheckOutcome } from '@upwatch/checks';
import {
  CheckResult,
  DatabaseModule,
  Incident,
  Monitor,
  MonitorStatus,
  MonitorType,
  User,
} from '@upwatch/entities';
import { startTestMongo, type TestMongo } from '@upwatch/entities/testing';
import { CheckProcessor } from './check-processor.service';
import { IncidentNotifier } from '../notifications/incident-notifier.service';
import { CheckRunner } from './check-runner.service';

jest.setTimeout(120_000);

describe('CheckProcessor (MongoDB)', () => {
  let mongo: TestMongo;
  let orm: MikroORM;
  let em: EntityManager;
  let processor: CheckProcessor;
  const outcomes: CheckOutcome[] = [];
  const runner = {
    run: jest.fn(async () => outcomes.shift() ?? { ok: true, latencyMs: 1 }),
  };

  const notifier = { notify: jest.fn().mockResolvedValue(undefined) };

  const UP: CheckOutcome = { ok: true, latencyMs: 120, statusCode: 200 };
  const DOWN: CheckOutcome = {
    ok: false,
    latencyMs: 10_000,
    error: 'timeout after 10000 ms',
  };

  beforeAll(async () => {
    mongo = await startTestMongo();
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot(mongo.url)],
      providers: [
        CheckProcessor,
        { provide: CheckRunner, useValue: runner },
        { provide: IncidentNotifier, useValue: notifier },
      ],
    }).compile();
    await moduleRef.init();
    orm = moduleRef.get(MikroORM);
    em = moduleRef.get(EntityManager);
    processor = moduleRef.get(CheckProcessor);
  });

  afterAll(async () => {
    await orm?.schema.dropSchema();
    await orm?.close(true);
    await mongo?.stop();
  });

  async function createMonitor(fields: Partial<Monitor> = {}): Promise<string> {
    const fork = em.fork();
    const owner = fork.create(User, {
      email: `${Math.random()}@example.com`,
      passwordHash: 'x',
      statusSlug: `s-${Math.random().toString(36).slice(2)}`,
    });
    const monitor = fork.create(Monitor, {
      owner,
      name: 'Shop',
      type: MonitorType.Http,
      url: 'https://shop.example.com',
      intervalSeconds: 60,
      ...fields,
    });
    await fork.flush();
    return monitor.id;
  }

  const job = (monitorId: string) => ({
    monitorId,
    scheduledAt: new Date().toISOString(),
  });

  it('records results and opens/resolves incidents', async () => {
    const id = await createMonitor();
    outcomes.push(UP, DOWN, DOWN, DOWN, UP);

    const events = [];
    for (let i = 0; i < 5; i++) {
      const result = await processor.process(job(id));
      events.push('event' in result ? result.event : result.skipped);
    }
    expect(events).toEqual([null, null, 'opened', null, 'resolved']);
    expect(notifier.notify.mock.calls.map(([event]) => event)).toEqual([
      'opened',
      'resolved',
    ]);

    const fork = em.fork();
    const monitor = await fork.findOneOrFail(Monitor, id);
    expect(monitor).toMatchObject({
      status: MonitorStatus.Up,
      consecutiveFailures: 0,
      lastLatencyMs: 120,
    });
    expect(monitor.lastCheckedAt).toBeInstanceOf(Date);

    const results = await fork.find(
      CheckResult,
      { monitor: id },
      { orderBy: { ts: 'asc' } },
    );
    expect(results.map((r) => r.status)).toEqual([
      'up',
      'down',
      'down',
      'down',
      'up',
    ]);
    expect(results[1]).toMatchObject({
      error: 'timeout after 10000 ms',
      latencyMs: 10_000,
    });

    const incidents = await fork.find(Incident, { monitor: id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0]).toMatchObject({ cause: 'timeout after 10000 ms' });
    expect(incidents[0].resolvedAt?.getTime()).toBeGreaterThanOrEqual(
      incidents[0].startedAt.getTime(),
    );
  });

  it('skips missing, paused and stale jobs without checking', async () => {
    runner.run.mockClear();
    const paused = await createMonitor({ enabled: false });
    const active = await createMonitor();

    await expect(
      processor.process(job('65a1f0c2e4b0a1b2c3d4e5f6')),
    ).resolves.toEqual({
      skipped: 'not-found',
    });
    await expect(processor.process(job(paused))).resolves.toEqual({
      skipped: 'disabled',
    });
    await expect(
      processor.process({
        monitorId: active,
        scheduledAt: new Date(Date.now() - 120_000).toISOString(),
      }),
    ).resolves.toEqual({ skipped: 'stale' });
    expect(runner.run).not.toHaveBeenCalled();
  });
});
