import { collectDefaultMetrics, Registry } from 'prom-client';

export { Counter, Gauge, Histogram } from 'prom-client';

/** Registry served on /metrics. Every UpWatch metric must be registered here. */
export const metricsRegistry = new Registry();

let initialized = false;

/** Adds the `service` label to every metric and enables Node.js process metrics. */
export function initMetrics(service: string): void {
  if (initialized) return;
  initialized = true;
  metricsRegistry.setDefaultLabels({ service });
  collectDefaultMetrics({ register: metricsRegistry });
}
