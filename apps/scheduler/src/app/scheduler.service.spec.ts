import { Test } from '@nestjs/testing';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { EntityManager, MikroORM } from '@mikro-orm/mongodb';
import { DatabaseModule, Monitor, MonitorType, User } from '@upwatch/entities';
import { startTestMongo, type TestMongo } from '@upwatch/entities/testing';
import { SCHEDULER_CONFIG } from '../config';
import { SchedulerService } from './scheduler.service';

jest.setTimeout(120_000);

describe('SchedulerService (MongoDB)', () => {
  let mongo: TestMongo;
  let orm: MikroORM;
  let em: EntityManager;
  let scheduler: SchedulerService;
  const publish = jest.fn().mockResolvedValue(true);

  beforeAll(async () => {
    mongo = await startTestMongo();
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule.forRoot(mongo.url)],
      providers: [
        SchedulerService,
        { provide: AmqpConnection, useValue: { publish } },
        { provide: SCHEDULER_CONFIG, useValue: { SCHEDULER_BATCH_SIZE: 2 } },
      ],
    }).compile();
    await moduleRef.init();
    orm = moduleRef.get(MikroORM);
    em = moduleRef.get(EntityManager);
    scheduler = moduleRef.get(SchedulerService);
  });

  afterAll(async () => {
    await orm?.schema.dropSchema();
    await orm?.close(true);
    await mongo?.stop();
  });

  beforeEach(async () => {
    publish.mockClear();
    await em.fork().nativeDelete(Monitor, {});
  });

  async function createMonitor(fields: Partial<Monitor>): Promise<Monitor> {
    const fork = em.fork();
    const owner = fork.create(User, {
      email: `${Math.random()}@example.com`,
      passwordHash: 'x',
      statusSlug: `s-${Math.random().toString(36).slice(2)}`,
    });
    const monitor = fork.create(Monitor, {
      owner,
      name: 'm',
      type: MonitorType.Http,
      url: 'https://example.com',
      intervalSeconds: 60,
      ...fields,
    });
    await fork.flush();
    return monitor;
  }

  it('publishes due monitors and schedules their next check', async () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const due = await createMonitor({
      nextCheckAt: new Date(now.getTime() - 1000),
    });
    await createMonitor({ nextCheckAt: new Date(now.getTime() + 1000) }); // not yet due
    await createMonitor({ nextCheckAt: new Date(0), enabled: false }); // paused

    await expect(scheduler.dispatchDueMonitors(now)).resolves.toBe(1);

    expect(publish).toHaveBeenCalledWith(
      'upwatch',
      'check.job',
      { monitorId: due.id, scheduledAt: now.toISOString() },
      expect.objectContaining({ persistent: true }),
    );
    const reloaded = await em.fork().findOneOrFail(Monitor, due.id);
    expect(reloaded.nextCheckAt.getTime()).toBe(now.getTime() + 60_000);

    // Nothing is due anymore within the same second.
    publish.mockClear();
    await expect(scheduler.dispatchDueMonitors(now)).resolves.toBe(0);
    expect(publish).not.toHaveBeenCalled();
  });

  it('respects the batch size, oldest first', async () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const oldest = await createMonitor({
      nextCheckAt: new Date(now.getTime() - 30_000),
    });
    const middle = await createMonitor({
      nextCheckAt: new Date(now.getTime() - 20_000),
    });
    const newest = await createMonitor({
      nextCheckAt: new Date(now.getTime() - 10_000),
    });

    await expect(scheduler.dispatchDueMonitors(now)).resolves.toBe(2);
    const published = publish.mock.calls.map(([, , job]) => job.monitorId);
    expect(published).toEqual([oldest.id, middle.id]);

    await expect(scheduler.dispatchDueMonitors(now)).resolves.toBe(1);
    expect(publish.mock.calls.at(-1)?.[2].monitorId).toBe(newest.id);
  });
});
