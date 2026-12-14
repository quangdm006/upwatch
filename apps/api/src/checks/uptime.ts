/** Uptime percentages for the three standard windows; null when there is no data. */
export interface UptimeDto {
  h24: number | null;
  d7: number | null;
  d30: number | null;
}

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

/** Percentage of successful checks, rounded to 2 decimals. */
export function toPercent(up: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((up / total) * 10_000) / 100;
}

export const LATENCY_RANGES = ['1h', '24h', '7d', '30d'] as const;
export type LatencyRange = (typeof LATENCY_RANGES)[number];

/** How far back each chart range goes and how results are grouped into points. */
export const RANGE_SETTINGS: Record<
  LatencyRange,
  { durationMs: number; unit: 'minute' | 'hour'; binSize: number }
> = {
  '1h': { durationMs: HOUR_MS, unit: 'minute', binSize: 1 },
  '24h': { durationMs: DAY_MS, unit: 'minute', binSize: 15 },
  '7d': { durationMs: 7 * DAY_MS, unit: 'hour', binSize: 2 },
  '30d': { durationMs: 30 * DAY_MS, unit: 'hour', binSize: 6 },
};

export const NO_UPTIME: UptimeDto = { h24: null, d7: null, d30: null };
