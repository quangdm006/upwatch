import { MikroORM } from '@mikro-orm/mongodb';
import { CheckResult } from './check-result.entity.js';
import { Incident } from './incident.entity.js';
import { Monitor, MonitorStatus, MonitorType } from './monitor.entity.js';
import { createOrmConfig } from './orm.config.js';
import { User } from './user.entity.js';

describe('entity metadata', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    // Discovery validates every entity definition; no database is needed.
    orm = await MikroORM.init(
      createOrmConfig('mongodb://localhost:27017/upwatch_test', {
        connect: false,
      }),
    );
  });

  afterAll(() => orm.close());

  it('maps entities to the expected collections', () => {
    const metadata = orm.getMetadata();
    expect(metadata.get(User.name).collection).toBe('users');
    expect(metadata.get(Monitor.name).collection).toBe('monitors');
    expect(metadata.get(Incident.name).collection).toBe('incidents');
    expect(metadata.get(CheckResult.name).collection).toBe('check_results');
  });

  it('stores the check result monitor reference as the time-series metaField', () => {
    const meta = orm.getMetadata().get(CheckResult.name);
    expect(meta.properties.monitor.fieldNames).toEqual(['monitorId']);
    expect(meta.properties.ts.fieldNames).toEqual(['ts']);
  });

  it('never serializes the password hash', () => {
    const meta = orm.getMetadata().get(User.name);
    expect(meta.properties.passwordHash.hidden).toBe(true);
  });

  it('applies monitor defaults', () => {
    const em = orm.em.fork();
    const monitor = em.create(Monitor, {
      owner: em.getReference(User, '65a1f0c2e4b0a1b2c3d4e5f6'),
      name: 'example',
      type: MonitorType.Http,
      url: 'https://example.com',
      intervalSeconds: 60,
    });
    expect(monitor.enabled).toBe(true);
    expect(monitor.status).toBe(MonitorStatus.Pending);
    expect(monitor.consecutiveFailures).toBe(0);
  });
});
