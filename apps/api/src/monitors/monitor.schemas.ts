import {
  MONITOR_DEFAULT_TIMEOUT_MS,
  MONITOR_INTERVAL_MAX_SECONDS,
  MONITOR_INTERVAL_MIN_SECONDS,
} from '@upwatch/entities';
import { z } from 'zod';
import { LATENCY_RANGES } from '../checks/uptime';

const name = z.string().trim().min(1, 'is required').max(100);
const intervalSeconds = z
  .number()
  .int()
  .min(
    MONITOR_INTERVAL_MIN_SECONDS,
    `must be at least ${MONITOR_INTERVAL_MIN_SECONDS} seconds`,
  )
  .max(
    MONITOR_INTERVAL_MAX_SECONDS,
    `must be at most ${MONITOR_INTERVAL_MAX_SECONDS} seconds`,
  );
const timeoutMs = z.number().int().min(1000).max(30_000);
const url = z
  .url({ protocol: /^https?$/, error: 'must be an http:// or https:// URL' })
  .max(2048);
const expectedStatusCode = z.number().int().min(100).max(599);
/** Empty or missing keyword means "do not check the body". */
const keyword = z
  .string()
  .trim()
  .max(200)
  .nullish()
  .transform((value) => value || undefined);
const host = z
  .string()
  .trim()
  .min(1)
  .max(253)
  .regex(
    /^([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)*[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$|^[0-9a-fA-F:]+$/,
    'must be a hostname or IP address',
  );
const port = z.number().int().min(1).max(65_535);

const common = {
  name,
  intervalSeconds,
  timeoutMs: timeoutMs.default(MONITOR_DEFAULT_TIMEOUT_MS),
  enabled: z.boolean().default(true),
};

export const httpMonitorSchema = z.object({
  type: z.literal('http'),
  ...common,
  url,
  expectedStatusCode: expectedStatusCode.default(200),
  keyword,
});

export const tcpMonitorSchema = z.object({
  type: z.literal('tcp'),
  ...common,
  host,
  port,
});

export const createMonitorSchema = z.discriminatedUnion('type', [
  httpMonitorSchema,
  tcpMonitorSchema,
]);
export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;

/** Partial update; the monitor type cannot change. The merged result is re-validated. */
export const updateMonitorSchema = z
  .object({
    name,
    intervalSeconds,
    timeoutMs,
    enabled: z.boolean(),
    url,
    expectedStatusCode,
    keyword: z.string().trim().max(200).nullable(),
    host,
    port,
  })
  .partial()
  .strict();
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;

export const latencyQuerySchema = z.object({
  range: z.enum(LATENCY_RANGES).default('24h'),
});
