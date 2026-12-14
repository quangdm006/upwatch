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
    /** Bot token from @BotFather. Empty: notifications are disabled. */
    TELEGRAM_BOT_TOKEN: z
      .string()
      .trim()
      .optional()
      .transform((token) => token || undefined),
    /** Override only for tests. */
    TELEGRAM_API_URL: z.url().default('https://api.telegram.org'),
  });

export type WorkerConfig = z.infer<typeof workerEnvSchema>;

export const WORKER_CONFIG = Symbol('WORKER_CONFIG');
