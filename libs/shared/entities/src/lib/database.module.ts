import {
  Inject,
  Logger,
  Module,
  type DynamicModule,
  type OnModuleInit,
} from '@nestjs/common';
import { MikroORM } from '@mikro-orm/core';
import type { MongoDriver } from '@mikro-orm/mongodb';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { createOrmConfig } from './orm.config.js';
import { ensureDatabaseSchema } from './schema.js';

/**
 * MongoDB access for a NestJS app: MikroORM connection plus an idempotent schema setup
 * (time-series collection + indexes) that runs once at startup, before the app serves.
 */
@Module({})
export class DatabaseModule implements OnModuleInit {
  private readonly logger = new Logger(DatabaseModule.name);

  constructor(@Inject(MikroORM) private readonly orm: MikroORM<MongoDriver>) {}

  static forRoot(mongoUrl: string): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      imports: [MikroOrmModule.forRoot(createOrmConfig(mongoUrl))],
    };
  }

  async onModuleInit(): Promise<void> {
    await ensureDatabaseSchema(this.orm);
    this.logger.log('Database schema is up to date');
  }
}
