import { Module, type DynamicModule } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AmqpConnection, RabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { EntityManager } from '@mikro-orm/mongodb';
import { ConfigModule } from '@upwatch/config';
import { DatabaseModule } from '@upwatch/entities';
import { createRabbitMqConfig } from '@upwatch/messaging';
import { ObservabilityModule, ReadinessService } from '@upwatch/observability';
import { SCHEDULER_CONFIG, type SchedulerConfig } from '../config';
import { SchedulerService } from './scheduler.service';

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

  static register(config: SchedulerConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.register(SCHEDULER_CONFIG, config),
        ObservabilityModule.forRoot('scheduler'),
        DatabaseModule.forRoot(config.MONGO_URL),
        RabbitMQModule.forRoot(createRabbitMqConfig(config.RABBITMQ_URL)),
        ScheduleModule.forRoot(),
      ],
      providers: [SchedulerService],
    };
  }
}
