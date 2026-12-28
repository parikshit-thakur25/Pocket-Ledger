import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: '../../.env' });
dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).default('postgresql://parikshit@localhost:5432/pocketledger?schema=public'),
  TEST_DATABASE_URL: z.string().optional(),
  APP_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  TRUST_PROXY: z.coerce.number().int().min(0).optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  TRUST_PROXY: parsed.data.TRUST_PROXY ?? (parsed.data.NODE_ENV === 'production' ? 1 : 0),
};
export const isProd = env.NODE_ENV === 'production';
export const SESSION_COOKIE_NAME = 'pl_session';
export const SESSION_TTL_DAYS = 30;
