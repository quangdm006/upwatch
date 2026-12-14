import {
  Counter,
  Gauge,
  Histogram,
  metricsRegistry,
} from '@upwatch/observability';

export const jobsPublished = new Counter({
  name: 'upwatch_check_jobs_published_total',
  help: 'Check jobs published to RabbitMQ',
  registers: [metricsRegistry],
});

export const dueMonitors = new Gauge({
  name: 'upwatch_scheduler_due_monitors',
  help: 'Monitors found due in the last tick',
  registers: [metricsRegistry],
});

export const tickDuration = new Histogram({
  name: 'upwatch_scheduler_tick_duration_seconds',
  help: 'Time spent dispatching due monitors per tick',
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
  registers: [metricsRegistry],
});
