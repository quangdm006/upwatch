import { MikroORM } from '@mikro-orm/mongodb';
import { startTestMongo, type TestMongo } from '../testing/index.js';
import { CHECK_RESULTS_TTL_SECONDS } from './check-result.entity.js';
import { createOrmConfig } from './orm.config.js';
import { ensureDatabaseSchema } from './schema.js';

jest.setTimeout(120_000);

describe('ensureDatabaseSchema (MongoDB)', () => {
  let mongo: TestMongo;
  let orm: MikroORM;

  beforeAll(async () => {
    mongo = await startTestMongo();
    orm = await MikroORM.init(createOrmConfig(mongo.url));
  });

  afterAll(async () => {
    await orm?.schema.dropSchema();
    await orm?.close(true);
    await mongo?.stop();
  });

  it('creates check_results as a time-series collection with a 90-day TTL', async () => {
    await ensureDatabaseSchema(orm);
    // Second run must be a no-op.
    await ensureDatabaseSchema(orm);

    const db = orm.em.getConnection().getDb();
    const [info] = await db
      .listCollections({ name: 'check_results' })
      .toArray();
    expect(info).toMatchObject({
      type: 'timeseries',
      options: {
        timeseries: { timeField: 'ts', metaField: 'monitorId' },
        expireAfterSeconds: CHECK_RESULTS_TTL_SECONDS,
      },
    });

    const names = (await db.listCollections().toArray()).map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining(['users', 'monitors', 'incidents']),
    );

    const userIndexes = await db.collection('users').indexes();
    expect(userIndexes.some((i) => i.unique && i.key['email'] === 1)).toBe(
      true,
    );
  });
});
