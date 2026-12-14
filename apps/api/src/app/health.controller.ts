import { Controller, Get } from '@nestjs/common';

/** Liveness probe. Readiness (/readyz) and /metrics are added with the observability lib. */
@Controller()
export class HealthController {
  @Get('healthz')
  healthz(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
