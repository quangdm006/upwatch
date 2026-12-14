import {
  baseEnvSchema,
  mongoEnvSchema,
  rabbitmqEnvSchema,
} from '@upwatch/config';
import { z } from 'zod';

export const schedulerEnvSchema = baseEnvSchema
  .extend(mongoEnvSchema.shape)
  .extend(rabbitmqEnvSchema.shape)
  .extend({
    /** Most monitors dispatched per one-second tick. */
    SCHEDULER_BATCH_SIZE: z.coerce
      .number()
      .int()
      .min(1)
      .max(10_000)
      .default(500),
  });

export type SchedulerConfig = z.infer<typeof schedulerEnvSchema>;

export const SCHEDULER_CONFIG = Symbol('SCHEDULER_CONFIG');
