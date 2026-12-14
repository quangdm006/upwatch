import { Module, type DynamicModule } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/mongodb';
import { DatabaseModule } from '@upwatch/entities';
import { ObservabilityModule, ReadinessService } from '@upwatch/observability';
import { AuthModule } from '../auth/auth.module';
import { API_CONFIG, type ApiConfig } from '../config';
import { IncidentsModule } from '../incidents/incidents.module';
import { MonitorsModule } from '../monitors/monitors.module';
import { StatusPageModule } from '../status-page/status-page.module';
import { ConfigModule } from '@upwatch/config';

@Module({})
export class AppModule {
  constructor(readiness: ReadinessService, em: EntityManager) {
    readiness.register('mongodb', async () => {
      await em.getConnection().getDb().command({ ping: 1 });
    });
  }

  static register(config: ApiConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.register(API_CONFIG, config),
        ObservabilityModule.forRoot('api'),
        DatabaseModule.forRoot(config.MONGO_URL),
        AuthModule,
        MonitorsModule,
        IncidentsModule,
        StatusPageModule,
      ],
    };
  }
}
