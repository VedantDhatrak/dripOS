import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  PERSONAL_OWNER_ID: z.string().min(1).default('owner-local'),
  API_SECRET_TOKEN: z.string().min(8).default('dev-local-secret-token'),
  JWT_SECRET: z.string().min(16).default('dripos-dev-jwt-secret-change-me'),
  JWT_EXPIRES_IN: z.string().default('30d'),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  FROM_EMAIL: z.string().optional(),
  FROM_NAME: z.string().default('DripOS'),
  PUBLIC_API_URL: z.string().optional(),

  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/dripos'),

  MAX_IMAGE_UPLOAD_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(2 * 1024 * 1024),

  AI_PROVIDER: z.enum(['gemini', 'openai']).default('gemini'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_VISION_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_STYLIST_MODEL: z.string().default('gemini-3.5-flash-lite'),
  OPENAI_API_KEY: z.string().optional(),

  CUTOUT_PROVIDER: z
    .enum(['local', 'removebg', 'disabled'])
    .default('local'),
  REMOVE_BG_API_KEY: z.string().optional(),

  CORS_ORIGIN: z.string().default('*'),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function parseEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  return EnvSchema.parse(raw);
}

export const env = parseEnv();

