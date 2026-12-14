import { baseEnvSchema, mongoEnvSchema } from '@upwatch/config';
import { z } from 'zod';

export const apiEnvSchema = baseEnvSchema.extend(mongoEnvSchema.shape).extend({
  /** HMAC key for signing access tokens. Generate with: openssl rand -base64 48 */
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  /** Access token lifetime, e.g. 15m, 12h, 1d. */
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'use a number followed by s, m, h or d')
    .default('1d'),
});

export type ApiConfig = z.infer<typeof apiEnvSchema>;

/** Injection token for the validated config. */
export const API_CONFIG = Symbol('API_CONFIG');
