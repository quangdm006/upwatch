/**
 * UpWatch worker: consumes check jobs, runs HTTP/TCP checks, stores results and
 * opens/resolves incidents. Stateless; scale it horizontally.
 */
import { NestFactory } from '@nestjs/core';
import { loadConfig } from '@upwatch/config';
import {
  createLogger,
  signalNxReady,
  WinstonLoggerService,
} from '@upwatch/observability';
import { AppModule } from './app/app.module';
import { workerEnvSchema } from './config';

async function bootstrap() {
  const config = loadConfig(workerEnvSchema);
  const logger = new WinstonLoggerService(
    createLogger('worker', config.LOG_LEVEL),
  );

  const app = await NestFactory.create(AppModule.register(config), { logger });
  // SIGTERM: stop consuming, finish in-flight checks, close RabbitMQ and MongoDB.
  app.enableShutdownHooks();

  // HTTP only serves /healthz, /readyz and /metrics.
  const port = config.PORT ?? 3002;
  await app.listen(port);
  await signalNxReady(app.getHttpServer());
  logger.log(`worker listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
