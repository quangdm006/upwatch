import { Global, Module, type DynamicModule } from '@nestjs/common';
import { initMetrics } from './metrics.js';
import { ObservabilityController } from './observability.controller.js';
import { ReadinessService } from './readiness.service.js';

/** Paths that must stay outside an app's global prefix (e.g. /api/v1). */
export const OBSERVABILITY_PATHS = ['healthz', 'readyz', 'metrics'];

/** Adds /healthz, /readyz and /metrics to an app. */
@Global()
@Module({})
export class ObservabilityModule {
  static forRoot(service: string): DynamicModule {
    initMetrics(service);
    return {
      module: ObservabilityModule,
      controllers: [ObservabilityController],
      providers: [ReadinessService],
      exports: [ReadinessService],
    };
  }
}
