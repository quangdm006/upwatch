import { z } from 'zod';

export const credentialsSchema = z.object({
  email: z
    .email('must be a valid email address')
    .max(254)
    .transform((email) => email.toLowerCase()),
  password: z.string().min(8, 'must be at least 8 characters').max(128),
});
export type Credentials = z.infer<typeof credentialsSchema>;

export const updateMeSchema = z
  .object({
    /** Telegram chat id (numeric, negative for groups); null disables notifications. */
    telegramChatId: z
      .string()
      .trim()
      .regex(/^-?\d{1,20}$/, 'must be a numeric Telegram chat id')
      .nullable(),
  })
  .partial()
  .strict();
export type UpdateMe = z.infer<typeof updateMeSchema>;
