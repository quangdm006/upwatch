import { Counter, Histogram, metricsRegistry } from '@upwatch/observability';

export const checksTotal = new Counter({
  name: 'upwatch_checks_total',
  help: 'Checks executed, by monitor type and result',
  labelNames: ['type', 'result'] as const,
  registers: [metricsRegistry],
});

export const checkDuration = new Histogram({
  name: 'upwatch_check_duration_seconds',
  help: 'Check latency, by monitor type',
  labelNames: ['type'] as const,
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
  registers: [metricsRegistry],
});

export const jobsSkipped = new Counter({
  name: 'upwatch_check_jobs_skipped_total',
  help: 'Check jobs acknowledged without running a check',
  labelNames: ['reason'] as const,
  registers: [metricsRegistry],
});

export const incidentsTotal = new Counter({
  name: 'upwatch_incidents_total',
  help: 'Incidents opened and resolved',
  labelNames: ['event'] as const,
  registers: [metricsRegistry],
});
