import { z } from 'zod';

const envSchema = z.object({
  DISCORD_TOKEN: z.string().min(1, 'DISCORD_TOKEN is required'),
  GUILD_ID: z.string().min(1, 'GUILD_ID is required'),
  TICKET_CATEGORY_ID: z.string().min(1, 'TICKET_CATEGORY_ID is required'),
  // When true, message content is stripped of emails, phone numbers and
  // Discord mentions before being returned to the agent. Turn this ON when
  // the consuming agent is a cloud model and compliance forbids sending PII.
  PII_REDACT: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export const config = envSchema.parse(process.env);
