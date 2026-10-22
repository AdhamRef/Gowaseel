import path from "path"
import { defineConfig } from "vitest/config"

/**
 * Integration tests against a real MongoDB replica set (mongodb-memory-server)
 * with the Prisma schema pushed — transactions behave as on Atlas.
 * Vendor APIs are always mocked; no live paid calls.
 */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    globalSetup: ["tests/integration/globalSetup.ts"],
    setupFiles: ["tests/integration/setupGuard.ts"],
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    fileParallelism: false,
    // Generous: real replica-set transactions are slow on constrained disks.
    testTimeout: 180_000,
    hookTimeout: 120_000,
    env: { NODE_ENV: "test", LOG_LEVEL: "silent", STORAGE_DRIVER: "local", STORAGE_LOCAL_DIR: ".storage-test", AUTH_SECRET: "test-secret", APP_URL: "http://localhost:3000" },
  },
})
