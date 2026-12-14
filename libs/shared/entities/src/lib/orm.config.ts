import { defineConfig, type Options } from '@mikro-orm/mongodb';
import { BaseEntity } from './base.entity.js';
import { CheckResult } from './check-result.entity.js';
import { Incident } from './incident.entity.js';
import { Monitor } from './monitor.entity.js';
import { User } from './user.entity.js';

/** Every entity, listed explicitly (apps are bundled, so folder-based discovery is not used). */
export const ENTITIES = [BaseEntity, User, Monitor, Incident, CheckResult];

/**
 * MikroORM options shared by api, scheduler and worker.
 * `clientUrl` comes from the MONGO_URL env var; the database name is read from its path.
 */
export function createOrmConfig(
  clientUrl: string,
  overrides: Partial<Options> = {},
): Options {
  return defineConfig({
    clientUrl,
    entities: ENTITIES,
    // Indexes are created explicitly by ensureDatabaseSchema(), not on every start.
    ensureIndexes: false,
    discovery: { disableDynamicFileAccess: true },
    ...overrides,
  });
}
