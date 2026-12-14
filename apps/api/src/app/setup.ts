import type { INestApplication } from '@nestjs/common';
import type { Express } from 'express';
import { OBSERVABILITY_PATHS } from '@upwatch/observability';

/** HTTP settings shared by main.ts and the e2e tests. */
export function configureApp(app: INestApplication): void {
  // Every route lives under /api/v1 except probes and metrics.
  app.setGlobalPrefix('api/v1', { exclude: OBSERVABILITY_PATHS });
  const express = app.getHttpAdapter().getInstance() as Express;
  // Behind ingress-nginx / Cloudflare: trust X-Forwarded-* for the client IP.
  express.set('trust proxy', true);
  express.disable('x-powered-by');
  // SIGTERM (e.g. Kubernetes pod shutdown): stop accepting requests, close MongoDB.
  app.enableShutdownHooks();
}
