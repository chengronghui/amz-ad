import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_DRIVER: z.enum(['sqlite', 'postgres']).default('sqlite'),
  DATABASE_URL: z.string().min(1),
  SQLITE_PATH: z.string().default('./data/amz-ad.sqlite'),
  SESSION_COOKIE_NAME: z.string().default('amz_session'),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  MINIO_ENDPOINT: z.string().optional(),
  MINIO_REGION: z.string().default('us-east-1'),
  MINIO_BUCKET: z.string().default('amz-ad-private'),
  MINIO_ACCESS_KEY: z.string().optional(),
  MINIO_SECRET_KEY: z.string().optional(),
  LLM_BASE_URL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().optional(),
  LINGXING_BASE_URL: z.string().default('https://openapi.lingxing.com'),
  LINGXING_APP_ID: z.string().optional(),
  LINGXING_APP_SECRET: z.string().optional(),
  BOOTSTRAP_USERNAME: z.string().default('admin'),
  BOOTSTRAP_PASSWORD: z.string().default('change-me-please'),
});

export type AppConfig = z.infer<typeof envSchema> & {
  sessionTtlDays: number;
  isProduction: boolean;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.parse(env);
  return {
    ...parsed,
    sessionTtlDays: parsed.SESSION_TTL_DAYS,
    isProduction: parsed.NODE_ENV === 'production',
  };
}
