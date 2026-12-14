import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/mongodb';
import type { CheckOutcome } from '@upwatch/checks';
import { CheckResult, CheckStatus, Incident, Monitor } from '@upwatch/entities';
import type { CheckJobMessage } from '@upwatch/messaging';
import { IncidentNotifier } from '../notifications/incident-notifier.service';
import { CheckRunner } from './check-runner.service';
import { evaluateCheck, type IncidentEvent } from './evaluate';
import {
  checkDuration,
  checksTotal,
  incidentsTotal,
  jobsSkipped,
} from './worker.metrics';

export type ProcessResult =
  | { skipped: 'not-found' | 'disabled' | 'stale' }
  | {
      skipped?: undefined;
      outcome: CheckOutcome;
      event: IncidentEvent | null;
      incident: Incident | null;
    };

/**
 * Handles one check job: run the check, store the result, update the monitor state and
 * open/resolve incidents.
 */
@Injectable()
export class CheckProcessor {
  private readonly logger = new Logger(CheckProcessor.name);

  constructor(
    private readonly em: EntityManager,
    private readonly runner: CheckRunner,
    private readonly notifier: IncidentNotifier,
  ) {}

  async process(
    job: CheckJobMessage,
    now: () => Date = () => new Date(),
  ): Promise<ProcessResult> {
    const em = this.em.fork();
    const monitor = await em.findOne(Monitor, { id: job.monitorId });
    if (!monitor) return this.skip('not-found');
    if (!monitor.enabled) return this.skip('disabled');
    // A job older than one interval was queued while workers were down or slow; a newer
    // job for the same monitor is (or will be) queued, so do not check twice.
    if (
      now().getTime() - Date.parse(job.scheduledAt) >
      monitor.intervalSeconds * 1000
    ) {
      return this.skip('stale');
    }

    const outcome = await this.runner.run(monitor);
    const checkedAt = now();
    checksTotal.inc({ type: monitor.type, result: outcome.ok ? 'up' : 'down' });
    checkDuration.observe({ type: monitor.type }, outcome.latencyMs / 1000);

    em.create(CheckResult, {
      ts: checkedAt,
      monitor: monitor.id,
      status: outcome.ok ? CheckStatus.Up : CheckStatus.Down,
      latencyMs: outcome.latencyMs,
      statusCode: outcome.statusCode,
      error: outcome.error,
    });

    const evaluation = evaluateCheck(monitor, outcome.ok);
    monitor.status = evaluation.status;
    monitor.consecutiveFailures = evaluation.consecutiveFailures;
    monitor.lastCheckedAt = checkedAt;
    monitor.lastLatencyMs = outcome.ok
      ? outcome.latencyMs
      : monitor.lastLatencyMs;

    let incident: Incident | null = null;
    if (evaluation.event === 'opened') {
      incident = em.create(Incident, {
        monitor: monitor.id,
        startedAt: checkedAt,
        cause: outcome.error ?? 'check failed',
      });
    } else if (evaluation.event === 'resolved') {
      incident = await em.findOne(
        Incident,
        { monitor: monitor.id, resolvedAt: null },
        { orderBy: { startedAt: 'desc' } },
      );
      if (incident) incident.resolvedAt = checkedAt;
    }
    await em.flush();

    if (evaluation.event) {
      incidentsTotal.inc({ event: evaluation.event });
      this.logger.log(
        `Incident ${evaluation.event} for monitor ${monitor.id} (${monitor.name})`,
      );
      if (incident)
        await this.notifier.notify(evaluation.event, monitor, incident);
    }
    return { outcome, event: evaluation.event, incident };
  }

  private skip(reason: 'not-found' | 'disabled' | 'stale'): ProcessResult {
    jobsSkipped.inc({ reason });
    return { skipped: reason };
  }
}
