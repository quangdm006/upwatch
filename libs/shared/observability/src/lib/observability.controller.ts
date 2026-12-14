import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common';
import { metricsRegistry } from './metrics.js';
import { ReadinessService, type ReadinessReport } from './readiness.service.js';

/** Probe and metrics endpoints, mounted outside the API prefix. */
@Controller()
export class ObservabilityController {
  constructor(private readonly readiness: ReadinessService) {}

  /** Liveness: the process is up and the event loop responds. */
  @Get('healthz')
  healthz(): { status: 'ok' } {
    return { status: 'ok' };
  }

  /** Readiness: every dependency answers. Returns 503 otherwise. */
  @Get('readyz')
  async readyz(): Promise<ReadinessReport> {
    const report = await this.readiness.report();
    if (report.status !== 'ok') {
      throw new ServiceUnavailableException(report);
    }
    return report;
  }

  @Get('metrics')
  @Header('Content-Type', metricsRegistry.contentType)
  metrics(): Promise<string> {
    return metricsRegistry.metrics();
  }
}
