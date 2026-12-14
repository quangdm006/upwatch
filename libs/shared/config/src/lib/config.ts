import { z } from 'zod';

/**
 * Environment variables shared by every service.
 * Each app composes the schemas it needs (12-factor: all config comes from env).
 */
export const baseEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  LOG_LEVEL: z
    .enum(['error', 'warn', 'info', 'http', 'verbose', 'debug'])
    .default('info'),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
});

/** MongoDB connection (api, scheduler, worker). */
export const mongoEnvSchema = z.object({
  MONGO_URL: z.url({ protocol: /^mongodb(\+srv)?$/ }),
});

/** RabbitMQ connection (scheduler, worker). */
export const rabbitmqEnvSchema = z.object({
  RABBITMQ_URL: z.url({ protocol: /^amqps?$/ }),
});

export class ConfigError extends Error {
  constructor(readonly issues: string[]) {
    super(`Invalid environment configuration:\n  - ${issues.join('\n  - ')}`);
    this.name = 'ConfigError';
  }
}

/**
 * Parses and validates `env` against `schema`.
 * Throws a ConfigError listing every invalid variable, so a service fails fast at startup.
 * Error messages never include the values themselves (they may be secrets).
 */
export function loadConfig<T extends z.ZodType>(
  schema: T,
  env: Record<string, string | undefined> = process.env,
): z.infer<T> {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(
      result.error.issues.map(
        (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
      ),
    );
  }
  return result.data;
}
