# @upwatch/entities

MikroORM entities for MongoDB: `users`, `monitors`, `incidents` and the time-series
collection `check_results` (timeField `ts`, metaField `monitorId`, TTL 90 days).

- `createOrmConfig(MONGO_URL)` — MikroORM options shared by all services.
- `ensureDatabaseSchema(orm)` — idempotent: creates the time-series collection, the other
  collections and their indexes.
