import { defineConfig, devices } from "@playwright/test"

/**
 * E2E tests run against a running app (web + worker) pointed at a disposable
 * database seeded with `npm run db:seed` and SOURCE_PROVIDER=demo,
 * DEMO_PROVIDER_CHARGES_CREDITS=true. NEVER point E2E_BASE_URL at production.
 *   E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... npm run test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    locale: "ar-EG",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
})
