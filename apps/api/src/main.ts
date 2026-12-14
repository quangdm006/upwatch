/**
 * UpWatch api: REST API (auth, monitors, uptime, status pages).
 */
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { baseEnvSchema, loadConfig } from '@upwatch/config';
import { AppModule } from './app/app.module';

async function bootstrap() {
  // Fails fast with a readable list if any env var is invalid.
  const config = loadConfig(baseEnvSchema);

  const app = await NestFactory.create(AppModule);
  // Every route lives under /api/v1 except the probes.
  app.setGlobalPrefix('api/v1', { exclude: ['healthz'] });
  // SIGTERM (e.g. Kubernetes pod shutdown) runs Nest shutdown hooks before exiting.
  app.enableShutdownHooks();

  const port = config.PORT ?? 3000;
  await app.listen(port);

  // Lets `nx serve` know the server is ready (only set when started by Nx).
  if (process.env.NX_READY_SIGNAL_SOCKET) {
    try {
      // Function keeps TypeScript and bundlers from rewriting or bundling the import
      const load = new Function('s', 'return import(s)') as (
        s: string,
      ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
      (await load('@nx/js/ready-signal')).emitReadySignal(app.getHttpServer());
    } catch {
      // @nx/js isn't installed
    }
  }
  Logger.log(`api listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
