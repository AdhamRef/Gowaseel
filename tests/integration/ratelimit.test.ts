import { beforeEach, describe, expect, it } from "vitest"
import { consumeRateLimit } from "@/server/ratelimit"
import { resetDb } from "./helpers"

/** Fixed-window limiter (server/ratelimit.ts), shared by every rate-limited route incl. /api/events. */
describe("rate limiter", () => {
  beforeEach(resetDb)

  it("allows a burst of concurrent first requests up to the limit (no false 429 while the bucket is created)", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => consumeRateLimit("ip:events:1.2.3.4", 120, 60)))
    expect(results.every((r) => r.allowed)).toBe(true)
  })

  it("still enforces the limit, also under concurrency", async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => consumeRateLimit("ip:events:5.6.7.8", 4, 60)))
    expect(results.filter((r) => r.allowed)).toHaveLength(4)
    expect((await consumeRateLimit("ip:events:5.6.7.8", 4, 60)).allowed).toBe(false)
    // other keys are independent
    expect((await consumeRateLimit("ip:events:9.9.9.9", 4, 60)).allowed).toBe(true)
  })
})
