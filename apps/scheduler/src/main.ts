/**
 * UpWatch scheduler: publishes a check job for every due monitor, once per second.
 * Runs as exactly 1 replica.
 */
import { NestFactory } from '@nestjs/core';
import { loadConfig } from '@upwatch/config';
import {
  createLogger,
  signalNxReady,
  WinstonLoggerService,
} from '@upwatch/observability';
import { AppModule } from './app/app.module';
import { schedulerEnvSchema } from './config';

async function bootstrap() {
  const config = loadConfig(schedulerEnvSchema);
  const logger = new WinstonLoggerService(
    createLogger('scheduler', config.LOG_LEVEL),
  );

  const app = await NestFactory.create(AppModule.register(config), { logger });
  // SIGTERM: finish the current tick, then close RabbitMQ and MongoDB.
  app.enableShutdownHooks();

  // HTTP only serves /healthz, /readyz and /metrics.
  const port = config.PORT ?? 3001;
  await app.listen(port);
  await signalNxReady(app.getHttpServer());
  logger.log(`scheduler listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
