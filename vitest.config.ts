import path from "path"
import { defineConfig } from "vitest/config"

/** Unit tests: pure functions, no database. */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  // Component tests render with the automatic JSX runtime (tsconfig keeps jsx: preserve for Next).
  esbuild: { jsx: "automatic" },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
    environment: "node",
    pool: "threads",
    env: { NODE_ENV: "test", LOG_LEVEL: "silent" },
  },
})
