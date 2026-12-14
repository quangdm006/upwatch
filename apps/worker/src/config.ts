import {
  baseEnvSchema,
  mongoEnvSchema,
  rabbitmqEnvSchema,
} from '@upwatch/config';
import { z } from 'zod';

export const workerEnvSchema = baseEnvSchema
  .extend(mongoEnvSchema.shape)
  .extend(rabbitmqEnvSchema.shape)
  .extend({
    /** Check jobs processed in parallel by one worker replica. */
    WORKER_PREFETCH: z.coerce.number().int().min(1).max(200).default(10),
  });

export type WorkerConfig = z.infer<typeof workerEnvSchema>;

export const WORKER_CONFIG = Symbol('WORKER_CONFIG');
