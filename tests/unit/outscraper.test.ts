import { afterEach, describe, expect, it } from "vitest"
import { mapOutscraperItem, outscraperPageSize, outscraperProvider, outscraperQueryText } from "@/server/providers/adapters/outscraper"
import type { ProviderContext, ProviderRuntimeConfig } from "@/server/providers/types"

const query = { intent: "BUSINESS" as const, categoryKey: "restaurants", keywords: null, keywordsNormalized: null, governorateKey: "cairo", cityKey: "cairo-city", districtKey: "nasr-city", requirePhone: false, requireWebsite: false }
const input = (limit: number, cursor: string | null = null) => ({ query, jobId: "j", userId: "u", limit, cursor, isDemoJob: false })

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown }

function ctx(handler: (c: Call) => Response | Promise<Response>, key: string | null = "test-key"): { ctx: ProviderContext; calls: Call[] } {
  const calls: Call[] = []
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    const c: Call = { url: String(url), method: init?.method ?? "GET", headers: (init?.headers ?? {}) as Record<string, string>, body: init?.body ? JSON.parse(String(init.body)) : null }
    calls.push(c)
    return handler(c)
  }) as typeof fetch
  return { ctx: { config: { timeoutMs: 30000 } as ProviderRuntimeConfig, signal: new AbortController().signal, fetchImpl, getSecret: (k) => (k === "OUTSCRAPER_API_KEY" ? key ?? undefined : undefined) }, calls }
}

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } })
const place = (i: number) => ({ name: `مطعم ${i}`, place_id: `p${i}`, phone: "+20 2 2222 000" + (i % 10), site: `https://r${i}.example`, full_address: "مدينة نصر، القاهرة", latitude: 30.05, longitude: 31.34, category: "Restaurant" })

afterEach(() => {
  delete process.env.OUTSCRAPER_BASE_URL
  delete process.env.OUTSCRAPER_POLL_MS
})

describe("Outscraper adapter", () => {
  it("builds the search text from the category and English location", () => {
    expect(outscraperQueryText(query)).toBe("restaurant, Nasr City, Cairo, Egypt")
    expect(outscraperQueryText({ ...query, keywords: "sushi" })).toMatch(/^sushi, /)
  })

  it("rounds full pages to multiples of 20 and sends small remainders as a last page", () => {
    expect(outscraperPageSize(57)).toEqual({ size: 40, canContinue: true })
    expect(outscraperPageSize(500)).toEqual({ size: 100, canContinue: true })
    expect(outscraperPageSize(13)).toEqual({ size: 13, canContinue: false })
  })

  it("POSTs the official request shape with the API key header", async () => {
    const { ctx: c, calls } = ctx(() => json({ id: "r1", status: "Success", data: [[place(1), place(2)]] }))
    const page = await outscraperProvider.search(input(40), c)
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe("https://api.app.outscraper.com/google-maps-search")
    expect(calls[0].method).toBe("POST")
    expect(calls[0].headers["X-API-KEY"]).toBe("test-key")
    expect(calls[0].body).toMatchObject({ query: ["restaurant, Nasr City, Cairo, Egypt"], organizationsPerQueryLimit: 40, skipPlaces: 0, language: "ar", region: "EG", dropDuplicates: true, async: true })
    expect(page.items.map((i) => i.externalId)).toEqual(["p1", "p2"])
    expect(page.items[0]).toMatchObject({ website: "https://r1.example", lat: 30.05 })
    expect(page.usage).toMatchObject({ requests: 1, rawRecords: 2 })
    // Only the fields we map are requested (no paid enrichments).
    expect((calls[0].body as { fields: string }).fields.split(",")).toEqual(expect.arrayContaining(["rating", "reviews", "business_status", "verified", "site", "phone"]))
    expect(calls[0].body).not.toHaveProperty("enrichment")
    expect(calls[0].body).not.toHaveProperty("filters")
    // fewer than requested → no next page
    expect(page.nextCursor).toBeNull()
  })

  it("pages with skipPlaces when a full page comes back", async () => {
    const { ctx: c, calls } = ctx(() => json({ status: "Success", data: [Array.from({ length: 20 }, (_, i) => place(i))] }))
    const first = await outscraperProvider.search(input(20), c)
    expect(first.nextCursor).toBe("20")
    await outscraperProvider.search(input(20, first.nextCursor), c)
    expect((calls[1].body as { skipPlaces: number }).skipPlaces).toBe(20)
  })

  it("polls /requests/{id} when Outscraper turns the task async", async () => {
    process.env.OUTSCRAPER_POLL_MS = "5"
    let polls = 0
    const { ctx: c, calls } = ctx((call) => {
      if (call.url.endsWith("/google-maps-search")) return json({ id: "abc", status: "Pending" })
      polls++
      return polls < 2 ? json({ id: "abc", status: "Pending" }) : json({ id: "abc", status: "Success", data: [[place(7)]] })
    })
    const page = await outscraperProvider.search(input(20), c)
    expect(calls.map((x) => x.url)).toEqual([
      "https://api.app.outscraper.com/google-maps-search",
      "https://api.app.outscraper.com/requests/abc",
      "https://api.app.outscraper.com/requests/abc",
    ])
    expect(page.items[0].externalId).toBe("p7")
    expect(page.usage.requests).toBe(3)
  })

  it("maps Outscraper error bodies to typed errors", async () => {
    const auth = ctx(() => json({ error: true, errorMessage: "Invalid API key" }))
    await expect(outscraperProvider.search(input(20), auth.ctx)).rejects.toMatchObject({ kind: "AUTH", retryable: false })
    const other = ctx(() => json({ error: true, errorMessage: "Something broke" }))
    await expect(outscraperProvider.search(input(20), other.ctx)).rejects.toMatchObject({ kind: "UPSTREAM", retryable: true })
    const http = ctx(() => json({ message: "no" }, 401))
    await expect(outscraperProvider.search(input(20), http.ctx)).rejects.toMatchObject({ kind: "AUTH" })
  })

  it("falls back to the next host only on network failures", async () => {
    const net = ctx((call) => {
      if (call.url.startsWith("https://api.app.outscraper.com")) throw new TypeError("fetch failed")
      return json({ status: "Success", data: [[place(3)]] })
    })
    const page = await outscraperProvider.search(input(20), net.ctx)
    expect(net.calls.map((x) => new URL(x.url).host)).toEqual(["api.app.outscraper.com", "api.app.outscraper.cloud"])
    expect(page.items).toHaveLength(1)

    const http = ctx(() => json({ message: "bad request" }, 400))
    await expect(outscraperProvider.search(input(20), http.ctx)).rejects.toThrow()
    expect(http.calls).toHaveLength(1)
  })

  it("requires the API key and checks health without spending", async () => {
    const none = ctx(() => json({}), null)
    await expect(outscraperProvider.search(input(20), none.ctx)).rejects.toThrow(/OUTSCRAPER_API_KEY/)
    const h = ctx(() => json([]))
    const res = await outscraperProvider.healthCheck(h.ctx)
    expect(res.ok).toBe(true)
    expect(h.calls[0].url).toContain("/requests")
    expect(h.calls[0].method).toBe("GET")
  })
})

/** In-memory stand-in for the job memo the worker provides (SearchJobEvent-backed in production). */
function memo(initial: Record<string, string> = {}) {
  const store = { ...initial }
  return { store, api: { get: async (k: string) => store[k] || null, set: async (k: string, v: string) => void (store[k] = v) } }
}

describe("Outscraper adapter — attributes, billing and retries", () => {
  it("maps source attributes as-is (unknown stays null) and splits subtypes", () => {
    const r = mapOutscraperItem({ name: "x", place_id: "p", rating: 4.4, reviews: "37", business_status: "closed_temporarily", verified: "true", subtypes: "Cafe, Bakery" })!
    expect(r.attributes).toEqual({ rating: 4.4, reviewCount: 37, businessStatus: "CLOSED_TEMPORARILY", verified: true })
    expect(r.categories).toEqual(["Cafe", "Bakery"])
    expect(r.permanentlyClosed).toBe(false)
    const unknown = mapOutscraperItem({ name: "y", rating: 9, business_status: "whatever" })!
    expect(unknown.attributes).toEqual({ rating: null, reviewCount: null, businessStatus: null, verified: null })
    expect(mapOutscraperItem({ name: "z", business_status: "CLOSED_PERMANENTLY" })!.permanentlyClosed).toBe(true)
    // Emails/socials need paid enrichments we never request.
    expect(mapOutscraperItem({ name: "e", email_1: "a@b.example", facebook: "https://facebook.com/x" })!).toMatchObject({ emails: [], socialLinks: [] })
  })

  it("an empty search is billed as one place (documented)", async () => {
    const { ctx: c } = ctx(() => json({ status: "Success", data: [[]] }))
    expect((await outscraperProvider.search(input(20), c)).usage.rawRecords).toBe(1)
  })

  it("maps documented status codes to safe, typed errors", async () => {
    await expect(outscraperProvider.search(input(20), ctx(() => json({}, 402)).ctx)).rejects.toMatchObject({ kind: "AUTH", retryable: false, message: expect.stringMatching(/payment/) })
    await expect(outscraperProvider.search(input(20), ctx(() => json({}, 422)).ctx)).rejects.toMatchObject({ kind: "CONFIG", retryable: false })
    await expect(outscraperProvider.search(input(20), ctx(() => json({}, 429)).ctx)).rejects.toMatchObject({ kind: "RATE_LIMIT", retryable: true })
    // The key never appears in error messages.
    await expect(outscraperProvider.search(input(20), ctx(() => json({}, 401)).ctx)).rejects.not.toThrow(/test-key/)
  })

  it("stores the async task id, and a retry RESUMES it instead of paying for a new search", async () => {
    process.env.OUTSCRAPER_POLL_MS = "1"
    const m = memo()
    let posts = 0
    const pending = ctx((call) => {
      if (call.method === "POST") {
        posts++
        return json({ id: "task-1", status: "Pending" })
      }
      return json({ id: "task-1", status: "Pending" })
    })
    const short = { ...pending.ctx, config: { timeoutMs: 20 } as typeof pending.ctx.config, memo: m.api }
    await expect(outscraperProvider.search(input(20), short)).rejects.toMatchObject({ kind: "TIMEOUT", retryable: true })
    expect(JSON.parse(m.store["outscraper:0:20"]).id).toBe("task-1")

    // The worker retries: no new POST, just the stored task.
    const done = ctx((call) => {
      if (call.method === "POST") posts++
      return json({ id: "task-1", status: "Success", data: [[place(1), place(2)]] })
    })
    const page = await outscraperProvider.search(input(20), { ...done.ctx, memo: m.api })
    expect(posts).toBe(1)
    expect(done.calls.map((x) => `${x.method} ${new URL(x.url).pathname}`)).toEqual(["GET /requests/task-1"])
    expect(page.items).toHaveLength(2)
  })

  it("a failed task (204) is forgotten so the next attempt submits a fresh one", async () => {
    process.env.OUTSCRAPER_POLL_MS = "1"
    const m = memo({ "outscraper:0:20": JSON.stringify({ id: "dead", at: Date.now() }) })
    const failed = ctx(() => new Response(null, { status: 204 }))
    await expect(outscraperProvider.search(input(20), { ...failed.ctx, memo: m.api })).rejects.toMatchObject({ kind: "UPSTREAM", retryable: true })
    expect(m.store["outscraper:0:20"]).toBe("")
    expect(failed.calls.every((x) => x.method === "GET")).toBe(true)
  })
})
