import type { MikroORM } from '@mikro-orm/core';
import type { MongoDriver } from '@mikro-orm/mongodb';
import {
  CHECK_RESULTS_COLLECTION,
  CHECK_RESULTS_TTL_SECONDS,
} from './check-result.entity.js';

/** MongoDB error code when a collection already exists. */
const NAMESPACE_EXISTS = 48;

/**
 * Creates the collections and indexes UpWatch needs. Idempotent: safe to run on every start.
 *
 * `check_results` must be a time-series collection, and that can only be chosen when the
 * collection is created, so it is created here before MikroORM creates the others.
 */
export async function ensureDatabaseSchema(
  orm: MikroORM<MongoDriver>,
): Promise<void> {
  const db = orm.em.getConnection().getDb();

  const [existing] = await db
    .listCollections({ name: CHECK_RESULTS_COLLECTION })
    .toArray();

  if (!existing) {
    try {
      await db.createCollection(CHECK_RESULTS_COLLECTION, {
        timeseries: {
          timeField: 'ts',
          metaField: 'monitorId',
          granularity: 'seconds',
        },
        expireAfterSeconds: CHECK_RESULTS_TTL_SECONDS,
      });
    } catch (error) {
      // Another service created it at the same moment (NamespaceExists): fine.
      if ((error as { code?: number }).code !== NAMESPACE_EXISTS) throw error;
    }
  } else if (existing.type !== 'timeseries') {
    throw new Error(
      `Collection "${CHECK_RESULTS_COLLECTION}" exists but is not a time-series collection; ` +
        'drop it and restart to recreate it.',
    );
  }

  // Creates the remaining collections (existing ones are skipped) and the declared indexes.
  await orm.schema.createSchema({ ensureIndexes: true });
}
