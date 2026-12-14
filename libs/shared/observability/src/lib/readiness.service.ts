import { Injectable } from '@nestjs/common';

export type ReadinessCheck = () => Promise<void> | void;

export interface ReadinessReport {
  status: 'ok' | 'error';
  checks: Record<string, 'ok' | 'error'>;
}

/**
 * Collects the dependency checks behind /readyz (MongoDB, RabbitMQ, ...).
 * Each app registers its own checks at startup.
 */
@Injectable()
export class ReadinessService {
  private readonly checks = new Map<string, ReadinessCheck>();
  private shuttingDown = false;

  register(name: string, check: ReadinessCheck): void {
    this.checks.set(name, check);
  }

  /** Once called, /readyz fails so the load balancer stops sending traffic. */
  markShuttingDown(): void {
    this.shuttingDown = true;
  }

  async report(): Promise<ReadinessReport> {
    const checks: ReadinessReport['checks'] = {};
    await Promise.all(
      [...this.checks].map(async ([name, check]) => {
        try {
          await check();
          checks[name] = 'ok';
        } catch {
          checks[name] = 'error';
        }
      }),
    );
    const healthy =
      !this.shuttingDown && Object.values(checks).every((c) => c === 'ok');
    return { status: healthy ? 'ok' : 'error', checks };
  }
}
