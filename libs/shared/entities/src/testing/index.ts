import { randomUUID } from 'node:crypto';

/**
 * Test helper: a MongoDB for integration tests.
 * Uses MONGO_TEST_URL when set (e.g. a local mongod), otherwise starts a throw-away
 * container with testcontainers (needs Docker). Each call gets its own database.
 */
export interface TestMongo {
  url: string;
  stop(): Promise<void>;
}

export async function startTestMongo(): Promise<TestMongo> {
  const dbName = `upwatch_test_${randomUUID().slice(0, 8)}`;
  const external = process.env['MONGO_TEST_URL'];
  if (external) {
    return { url: withDatabase(external, dbName), stop: async () => undefined };
  }

  const { MongoDBContainer } = await import('@testcontainers/mongodb');
  const container = await new MongoDBContainer('mongo:7.0').start();
  return {
    url: `${withDatabase(container.getConnectionString(), dbName)}?directConnection=true`,
    stop: async () => {
      await container.stop();
    },
  };
}

function withDatabase(url: string, dbName: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${dbName}`;
  return parsed.toString().replace(/\?$/, '');
}
