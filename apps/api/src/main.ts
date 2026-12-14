/**
 * UpWatch api: REST API (auth, monitors, uptime, incidents, public status pages).
 */
import { NestFactory } from '@nestjs/core';
import { loadConfig } from '@upwatch/config';
import {
  createLogger,
  signalNxReady,
  WinstonLoggerService,
} from '@upwatch/observability';
import { AppModule } from './app/app.module';
import { configureApp } from './app/setup';
import { apiEnvSchema } from './config';

async function bootstrap() {
  // Fails fast with a readable list if any env var is invalid.
  const config = loadConfig(apiEnvSchema);
  const logger = new WinstonLoggerService(
    createLogger('api', config.LOG_LEVEL),
  );

  const app = await NestFactory.create(AppModule.register(config), { logger });
  configureApp(app);

  const port = config.PORT ?? 3000;
  await app.listen(port);

  await signalNxReady(app.getHttpServer());
  logger.log(`api listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
