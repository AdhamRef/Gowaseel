/**
 * SAFETY: integration tests wipe collections. Refuse to run unless the
 * database is the local in-memory replica set started by globalSetup — never
 * the real DATABASE_URL from .env (Prisma would otherwise auto-load it).
 */
import { inject } from "vitest"

const url = inject("testDatabaseUrl")
if (!url || !/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(url)) {
  throw new Error(`Refusing to run integration tests against non-local database: ${url ? url.replace(/\/\/[^@]*@/, "//***@") : "(unset)"}`)
}
process.env.DATABASE_URL = url

// Prisma auto-loads .env into process.env; make sure no real SMTP or vendor
// credentials from a developer .env can ever be used by tests.
for (const k of ["EMAIL_SERVER_USER", "EMAIL_SERVER_PASSWORD", "EMAIL_SERVER_HOST", "OUTSCRAPER_API_KEY", "APIFY_TOKEN", "GOOGLE_PLACES_API_KEY", "REDIS_URL", "S3_BUCKET", "AWS_S3_BUCKET_NAME"]) {
  process.env[k] = ""
}

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string
  }
}
