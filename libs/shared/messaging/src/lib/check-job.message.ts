import { z } from 'zod';

/**
 * Message published by the scheduler for every due monitor.
 * It only carries the monitor id: the worker loads the current monitor settings itself,
 * so an edited monitor is never checked with stale settings.
 */
export const checkJobMessageSchema = z.object({
  monitorId: z.string().regex(/^[a-f0-9]{24}$/, 'must be a MongoDB ObjectId'),
  /** When the scheduler decided the check was due (ISO 8601). */
  scheduledAt: z.iso.datetime(),
});

export type CheckJobMessage = z.infer<typeof checkJobMessageSchema>;

/** Validates an incoming message; throws a ZodError for malformed payloads. */
export function parseCheckJobMessage(payload: unknown): CheckJobMessage {
  return checkJobMessageSchema.parse(payload);
}
