import { z } from "zod"

/**
 * Server-side environment. Parsed lazily so that `next build` and unit tests
 * do not require every secret. Never import this from client components.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().optional(),
  APP_URL: z.string().optional(),
  NEXTAUTH_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  // Storage: "s3" (any S3-compatible incl. Cloudflare R2) or "local" (dev only).
  STORAGE_DRIVER: z.enum(["s3", "local"]).optional(),
  STORAGE_LOCAL_DIR: z.string().default(".storage"),
  STORAGE_SIGNING_SECRET: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  AUTH_SECRET: z.string().optional(),
  NEXTAUTH_SECRET: z.string().optional(),
  // Default discovery provider key used only when no routing policy exists yet.
  SOURCE_PROVIDER: z.string().default("demo"),
  // Allow demo-provider jobs to consume credits (non-production testing only).
  DEMO_PROVIDER_CHARGES_CREDITS: z.string().optional(),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
  WORKER_HEALTH_PORT: z.coerce.number().int().optional(),
  LOG_LEVEL: z.string().default("info"),
  // AI opportunity engine (server-only; never exposed to the client).
  OPENAI_API_KEY: z.string().optional(),
  ADMIN_EMAILS: z.string().optional(),
})

export type ServerEnv = z.infer<typeof schema>

let cached: ServerEnv | null = null

export function env(): ServerEnv {
  if (!cached) cached = schema.parse(process.env)
  return cached
}

/** For tests that mutate process.env. */
export function resetEnvCache() {
  cached = null
}

export function isProduction() {
  return env().NODE_ENV === "production"
}

/**
 * Staging/E2E only: demo-provider campaigns are charged like paid ones and then count as the
 * customer's real campaigns (dashboard state, repeat suggestions, usage). Always false in production.
 */
export function demoCampaignsArePaid() {
  return !isProduction() && env().DEMO_PROVIDER_CHARGES_CREDITS === "true"
}

export function appUrl() {
  const e = env()
  return (e.APP_URL || e.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "")
}

export function authSecret() {
  const e = env()
  const secret = e.AUTH_SECRET || e.NEXTAUTH_SECRET
  if (!secret && isProduction()) throw new Error("AUTH_SECRET is required in production")
  return secret || "dev-insecure-secret-change-me"
}
