import { Module, type DynamicModule } from '@nestjs/common';
import { AmqpConnection, RabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { EntityManager } from '@mikro-orm/mongodb';
import { ConfigModule } from '@upwatch/config';
import { DatabaseModule } from '@upwatch/entities';
import { createRabbitMqConfig } from '@upwatch/messaging';
import { ObservabilityModule, ReadinessService } from '@upwatch/observability';
import { CheckJobConsumer } from '../checks/check-job.consumer';
import { CheckProcessor } from '../checks/check-processor.service';
import { CheckRunner } from '../checks/check-runner.service';
import { WORKER_CONFIG, type WorkerConfig } from '../config';
import { IncidentNotifier } from '../notifications/incident-notifier.service';
import { TelegramClient } from '../notifications/telegram.client';

@Module({})
export class AppModule {
  constructor(
    readiness: ReadinessService,
    em: EntityManager,
    amqp: AmqpConnection,
  ) {
    readiness.register('mongodb', async () => {
      await em.getConnection().getDb().command({ ping: 1 });
    });
    readiness.register('rabbitmq', () => {
      if (!amqp.connected) throw new Error('RabbitMQ disconnected');
    });
  }

  static register(config: WorkerConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.register(WORKER_CONFIG, config),
        ObservabilityModule.forRoot('worker'),
        DatabaseModule.forRoot(config.MONGO_URL),
        RabbitMQModule.forRoot(
          createRabbitMqConfig(config.RABBITMQ_URL, {
            prefetchCount: config.WORKER_PREFETCH,
          }),
        ),
      ],
      providers: [
        CheckRunner,
        CheckProcessor,
        CheckJobConsumer,
        TelegramClient,
        IncidentNotifier,
      ],
    };
  }
}
