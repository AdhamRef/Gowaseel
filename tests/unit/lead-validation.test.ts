import { afterEach, describe, expect, it } from "vitest"
import fixture from "../data/outscraper/google-maps-reviews.json"
import { mapBusinessStatus } from "@/server/providers/adapters/outscraper"
import { buildReviewsQuery, fetchLatestReviews, matchReviewPlaces, reviewsPerPlace } from "@/server/providers/adapters/outscraperReviews"
import type { ProviderContext, ProviderRuntimeConfig } from "@/server/providers/types"
import { toOperatingStatus, parseOperatingStatus } from "@/server/validation/status"
import { classifyPlaceReviews, latestReviewTime, parseReviewTime, storedReviewUsable } from "@/server/validation/reviews"
import { checkPhone } from "@/server/validation/phone"
import { checkWebsite, classifyFetchError } from "@/server/validation/website"
import { SafeFetchError } from "@/server/net/safeFetch"
import { assessActivity, assessContactability, assessMatch, decideLead, type ActivityInput, type LeadControls } from "@/server/validation/assess"

const NOW = new Date("2026-10-25T12:00:00Z")
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86400_000)
const ACT_CFG = { statusMaxAgeDays: 30, reviewRecentDays: 365 }
const CONTROLS: LeadControls = { includeTemporarilyClosed: false, excludeUnknownStatus: false, minActivity: "any", minMatchScore: 0, minContactabilityScore: 0, lowMatchThreshold: 50 }

function act(over: Partial<ActivityInput> = {}): ActivityInput {
  return { status: "unknown", statusSource: "outscraper", statusAt: NOW, review: null, reviewCount: null, rating: null, website: null, ...over }
}
const review = (latest: Date | null, status: "FOUND" | "NO_REVIEW_DATE" | "NO_REVIEWS_FOUND" | "NO_REVIEWS_RETURNED" | "FAILED" = latest ? "FOUND" : "NO_REVIEWS_FOUND") =>
  ({ status, latestReviewAt: latest, checkedAt: NOW, source: "outscraper:google-maps-reviews" })

const MATCH_OK = { score: 100, reasons: [], parts: { category: 40, location: 40, keywords: 20 } }
const CONTACT_OK = assessContactability({ phoneChecks: [checkPhone("+201001234567", NOW)], website: null, websiteCheck: null, emails: [], socialLinks: [] })

describe("business status normalization", () => {
  it("maps each documented status (any case) and treats a missing/unknown one as unknown — never closed", () => {
    expect(toOperatingStatus(mapBusinessStatus("OPERATIONAL"))).toBe("operational")
    expect(toOperatingStatus(mapBusinessStatus("CLOSED_TEMPORARILY"))).toBe("temporarily_closed")
    expect(toOperatingStatus(mapBusinessStatus("closed permanently"))).toBe("permanently_closed")
    for (const missing of [undefined, null, "", "SOMETHING_ELSE", 3]) expect(toOperatingStatus(mapBusinessStatus(missing))).toBe("unknown")
    expect(parseOperatingStatus("temporarily_closed")).toBe("temporarily_closed")
    expect(parseOperatingStatus(null)).toBe("unknown")
    expect(parseOperatingStatus("CLOSED")).toBe("unknown")
  })
})

describe("review recency parsing (documented response fixture)", () => {
  const place = fixture.response.data[0] as Record<string, unknown>

  it("takes the NEWEST valid timestamp, not the first record", () => {
    // The documented example is not strictly ordered: 1616000898 is the newest.
    const r = classifyPlaceReviews(place, "outscraper:google-maps-reviews", NOW)
    expect(r.status).toBe("FOUND")
    expect(r.latestReviewAt?.toISOString()).toBe("2021-03-17T17:08:18.000Z")
    expect(r.reviewsReturned).toBe(3)
  })

  it("falls back to review_datetime_utc and rejects malformed / out-of-range dates", () => {
    expect(parseReviewTime({ review_datetime_utc: "03/17/2021 17:08:18" }, NOW)?.toISOString()).toBe("2021-03-17T17:08:18.000Z")
    expect(parseReviewTime({ review_timestamp: "1616000898" }, NOW)?.toISOString()).toBe("2021-03-17T17:08:18.000Z")
    expect(parseReviewTime({ review_timestamp: "yesterday" }, NOW)).toBeNull()
    expect(parseReviewTime({ review_timestamp: 99 }, NOW)).toBeNull() // 1970
    expect(parseReviewTime({ review_timestamp: Math.floor(NOW.getTime() / 1000) + 30 * 86400 }, NOW)).toBeNull() // future
    expect(parseReviewTime({ review_datetime_utc: "13/45/2021 10:00:00" }, NOW)).toBeNull()
    expect(parseReviewTime({ review_datetime_utc: "2021-03-17" }, NOW)).toBeNull()
    expect(parseReviewTime(null, NOW)).toBeNull()
  })

  it("keeps 'no reviews returned', 'no review date' and 'checked: no reviews' apart", () => {
    const src = "outscraper:google-maps-reviews"
    expect(classifyPlaceReviews(undefined, src, NOW)).toMatchObject({ status: "NO_REVIEWS_RETURNED", detail: "PLACE_NOT_RETURNED" })
    expect(classifyPlaceReviews({ reviews: 0, reviews_data: [] }, src, NOW).status).toBe("NO_REVIEWS_FOUND")
    expect(classifyPlaceReviews({ reviews: 12, reviews_data: [] }, src, NOW)).toMatchObject({ status: "NO_REVIEWS_RETURNED", detail: "REVIEWS_EXIST_NONE_RETURNED" })
    expect(classifyPlaceReviews({ reviews_data: [] }, src, NOW)).toMatchObject({ status: "NO_REVIEWS_RETURNED", detail: "REVIEW_TOTAL_UNKNOWN" })
    expect(classifyPlaceReviews({ reviews: 4, reviews_data: [{ review_text: "x" }, { review_timestamp: "bad" }] }, src, NOW)).toMatchObject({ status: "NO_REVIEW_DATE", reviewsReturned: 2 })
    expect(latestReviewTime("not-an-array", NOW)).toEqual({ latest: null, returned: 0 })
  })

  it("reuses stored checks within the refresh windows (success long, failure short)", () => {
    const cfg = { reviewRefreshDays: 30, reviewFailedRetryHours: 24 }
    expect(storedReviewUsable({ reviewCheckedAt: daysAgo(10), reviewCheckStatus: "FOUND" }, cfg, NOW)).toBe(true)
    expect(storedReviewUsable({ reviewCheckedAt: daysAgo(40), reviewCheckStatus: "FOUND" }, cfg, NOW)).toBe(false)
    expect(storedReviewUsable({ reviewCheckedAt: daysAgo(10), reviewCheckStatus: "NO_REVIEWS_FOUND" }, cfg, NOW)).toBe(true)
    expect(storedReviewUsable({ reviewCheckedAt: new Date(NOW.getTime() - 3600_000), reviewCheckStatus: "FAILED" }, cfg, NOW)).toBe(true)
    expect(storedReviewUsable({ reviewCheckedAt: daysAgo(2), reviewCheckStatus: "FAILED" }, cfg, NOW)).toBe(false)
    expect(storedReviewUsable({ reviewCheckedAt: null, reviewCheckStatus: null }, cfg, NOW)).toBe(false)
  })
})

describe("Outscraper reviews request", () => {
  type Call = { url: string; method: string }
  function ctx(handler: (c: Call) => Response, memo?: Map<string, string>): { ctx: ProviderContext; calls: Call[] } {
    const calls: Call[] = []
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const c = { url: String(url), method: init?.method ?? "GET" }
      calls.push(c)
      return handler(c)
    }) as typeof fetch
    const store = memo ?? new Map<string, string>()
    return {
      ctx: {
        config: { timeoutMs: 30_000 } as ProviderRuntimeConfig, signal: new AbortController().signal, fetchImpl,
        getSecret: (k) => (k === "OUTSCRAPER_API_KEY" ? "test-key" : undefined),
        memo: { get: async (k) => store.get(k) || null, set: async (k, v) => void store.set(k, v) },
      },
      calls,
    }
  }
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
  afterEach(() => delete process.env.OUTSCRAPER_POLL_MS)

  it("never asks for unlimited reviews and sorts newest first", () => {
    expect(reviewsPerPlace(0)).toBe(1)
    expect(reviewsPerPlace(500)).toBe(10)
    const qs = new URLSearchParams(buildReviewsQuery(["a", "b"], 3))
    expect(qs.getAll("query")).toEqual(["a", "b"])
    expect(qs.get("reviewsLimit")).toBe("3")
    expect(qs.get("sort")).toBe("newest")
    expect(qs.get("limit")).toBe("1")
  })

  it("batches places in one GET, matches them back by place_id and estimates billing", async () => {
    const id = fixture.response.data[0].place_id
    const { ctx: c, calls } = ctx(() => json(fixture.response))
    const r = await fetchLatestReviews([id, "missing-place"], c, { perPlace: 3, now: NOW })
    expect(calls).toHaveLength(1)
    expect(calls[0].method).toBe("GET")
    expect(calls[0].url).toMatch(/\/google-maps-reviews\?/)
    expect(r.byId.get(id)?.status).toBe("FOUND")
    expect(r.byId.get("missing-place")?.status).toBe("NO_REVIEWS_RETURNED")
    // 3 returned + "no reviews still consumes one review" for the missing place.
    expect(r.billedReviews).toBe(4)
  })

  it("resumes a stored task id on retry (no second paid submission) and surfaces task failure", async () => {
    process.env.OUTSCRAPER_POLL_MS = "1"
    const memo = new Map<string, string>()
    let n = 0
    const first = ctx(() => (++n === 1 ? json({ id: "rev-1", status: "Pending" }, 202) : json({ id: "rev-1", status: "Pending" })), memo)
    first.ctx.config.timeoutMs = 20
    await expect(fetchLatestReviews(["p1"], first.ctx, { perPlace: 3, now: NOW })).rejects.toMatchObject({ kind: "TIMEOUT", retryable: true })
    const second = ctx(() => json({ id: "rev-1", status: "Success", data: [{ place_id: "p1", reviews: 0, reviews_data: [] }] }), memo)
    const r = await fetchLatestReviews(["p1"], second.ctx, { perPlace: 3, now: NOW })
    expect(second.calls.every((c) => c.url.includes("/requests/rev-1"))).toBe(true)
    expect(r.byId.get("p1")?.status).toBe("NO_REVIEWS_FOUND")

    const failed = ctx(() => new Response(null, { status: 204 }))
    await expect(fetchLatestReviews(["p2"], failed.ctx, { perPlace: 3, now: NOW })).rejects.toMatchObject({ kind: "UPSTREAM" })
    const err = ctx(() => json({}, 500))
    await expect(fetchLatestReviews(["p3"], err.ctx, { perPlace: 3, now: NOW })).rejects.toMatchObject({ kind: "UPSTREAM" })
  })

  it("matches by google_id too", () => {
    const m = matchReviewPlaces(["0xabc:0x1"], [{ google_id: "0xabc:0x1", reviews: 0, reviews_data: [] }], NOW)
    expect(m.get("0xabc:0x1")?.status).toBe("NO_REVIEWS_FOUND")
  })
})

describe("activity confidence rules", () => {
  it("never turns uncertain evidence into a closure", () => {
    const reviews = [null, review(null), review(daysAgo(2000)), review(daysAgo(10)), review(null, "FAILED"), review(null, "NO_REVIEWS_RETURNED"), review(null, "NO_REVIEW_DATE")]
    for (const status of ["unknown", "operational", "temporarily_closed"] as const) {
      for (const r of reviews) {
        for (const website of [null, { status: "DOMAIN_NOT_FOUND" as const, checkedAt: NOW }, { status: "INCONCLUSIVE" as const, checkedAt: NOW }]) {
          for (const statusAt of [NOW, daysAgo(400), null]) {
            const a = assessActivity(act({ status, review: r, website, statusAt, reviewCount: 0 }), ACT_CFG, NOW)
            expect(a.state).not.toBe("confirmed_closed")
          }
        }
      }
    }
  })

  it("an old or missing review lowers nothing below what the status supports", () => {
    expect(assessActivity(act({ review: review(daysAgo(2000)) }), ACT_CFG, NOW)).toMatchObject({ state: "uncertain", reasons: expect.arrayContaining(["LATEST_REVIEW_OLD"]) })
    expect(assessActivity(act({ status: "operational" }), ACT_CFG, NOW).state).toBe("medium_confidence")
    expect(assessActivity(act({ status: "operational", review: review(daysAgo(2000)) }), ACT_CFG, NOW).state).toBe("medium_confidence")
    expect(assessActivity(act({ status: "operational", review: review(null, "FAILED") }), ACT_CFG, NOW).state).toBe("medium_confidence")
  })

  it("a recent review raises confidence (a signal, not proof)", () => {
    expect(assessActivity(act({ status: "operational", review: review(daysAgo(20)) }), ACT_CFG, NOW).state).toBe("high_confidence")
    expect(assessActivity(act({ review: review(daysAgo(20)) }), ACT_CFG, NOW).state).toBe("medium_confidence")
  })

  it("rating and review count are ONE engagement signal (no double counting)", () => {
    const engaged = act({ status: "operational", reviewCount: 500, rating: 4.9 })
    expect(assessActivity(engaged, ACT_CFG, NOW).state).toBe("medium_confidence")
    expect(assessActivity({ ...engaged, website: { status: "REACHABLE", checkedAt: NOW } }, ACT_CFG, NOW).state).toBe("high_confidence")
    const signals = assessActivity(engaged, ACT_CFG, NOW).evidence.filter((e) => e.key === "listing_engagement")
    expect(signals).toHaveLength(1)
  })

  it("permanent closure: confirmed only when reported and current; stale or contradicted → needs review", () => {
    expect(assessActivity(act({ status: "permanently_closed" }), ACT_CFG, NOW).state).toBe("confirmed_closed")
    expect(assessActivity(act({ status: "permanently_closed", statusAt: daysAgo(90) }), ACT_CFG, NOW)).toMatchObject({ state: "needs_review", reasons: ["CLOSED_STATUS_NOT_CURRENT"] })
    expect(assessActivity(act({ status: "permanently_closed", statusAt: null }), ACT_CFG, NOW).state).toBe("needs_review")
    expect(assessActivity(act({ status: "permanently_closed", review: review(daysAgo(5)) }), ACT_CFG, NOW)).toMatchObject({ state: "needs_review", reasons: ["CLOSED_BUT_RECENT_REVIEW"] })
  })

  it("temporarily closed + recent review stays temporarily closed: excluded by default, override delivers it", () => {
    const a = assessActivity(act({ status: "temporarily_closed", review: review(daysAgo(3)) }), ACT_CFG, NOW)
    expect(a).toMatchObject({ state: "needs_review", reasons: ["SOURCE_REPORTS_TEMPORARILY_CLOSED", "RECENT_REVIEW"] })
    const base = { status: "temporarily_closed" as const, activity: a, match: MATCH_OK, contact: CONTACT_OK }
    expect(decideLead(base, CONTROLS).exclude).toBe("TEMPORARILY_CLOSED")
    expect(decideLead(base, { ...CONTROLS, includeTemporarilyClosed: true })).toMatchObject({ exclude: null, tier: "LOWER_CONFIDENCE" })
  })
})

describe("decision and customer controls", () => {
  const withState = (state: "high_confidence" | "medium_confidence" | "uncertain") => ({ status: "unknown" as const, activity: { state, reasons: [], evidence: [] }, match: MATCH_OK, contact: CONTACT_OK })

  it("uncertain leads are delivered in the lower-confidence group by default — not removed", () => {
    expect(decideLead(withState("uncertain"), CONTROLS)).toMatchObject({ exclude: null, tier: "LOWER_CONFIDENCE", tierReasons: ["ACTIVITY_UNCERTAIN"] })
    expect(decideLead(withState("medium_confidence"), CONTROLS)).toMatchObject({ exclude: null, tier: "PRIMARY" })
  })

  it("explicit minimums exclude with a concise reason", () => {
    expect(decideLead(withState("uncertain"), { ...CONTROLS, minActivity: "medium" }).exclude).toBe("ACTIVITY_BELOW_MIN")
    expect(decideLead(withState("medium_confidence"), { ...CONTROLS, minActivity: "high" }).exclude).toBe("ACTIVITY_BELOW_MIN")
    expect(decideLead(withState("high_confidence"), { ...CONTROLS, minActivity: "high" }).exclude).toBeNull()
    expect(decideLead({ ...withState("high_confidence"), match: { ...MATCH_OK, score: 30 } }, { ...CONTROLS, minMatchScore: 50 }).exclude).toBe("MATCH_BELOW_MIN")
    expect(decideLead({ ...withState("high_confidence"), match: { ...MATCH_OK, score: 30 } }, CONTROLS)).toMatchObject({ exclude: null, tier: "LOWER_CONFIDENCE", tierReasons: ["LOW_MATCH"] })
    expect(decideLead(withState("high_confidence"), { ...CONTROLS, minContactabilityScore: 90 }).exclude).toBe("CONTACTABILITY_BELOW_MIN")
  })
})

describe("contact validation", () => {
  it("number-plan validity is not connectivity, and WhatsApp is never claimed", () => {
    const mobile = checkPhone("+201001234567", NOW)
    expect(mobile).toMatchObject({ syntax: "VALID", lineType: "mobile", connectivity: "NOT_VERIFIED", whatsapp: "NOT_VERIFIED" })
    expect(checkPhone("+20223456789", NOW)).toMatchObject({ syntax: "VALID", lineType: "landline" })
    expect(checkPhone("EG-HOTLINE:19123", NOW)).toMatchObject({ syntax: "VALID", lineType: "hotline" })
    expect(checkPhone("+20123", NOW)).toMatchObject({ syntax: "INVALID", lineType: "unknown" })
    expect(checkPhone("DEMO-0001", NOW).syntax).toBe("DEMO")
    const c = assessContactability({ phoneChecks: [mobile], website: null, websiteCheck: null, emails: [], socialLinks: [] })
    expect(c.reasons).toEqual(expect.arrayContaining(["PHONE_NUMBER_PLAN_VALID", "PHONE_CONNECTIVITY_NOT_VERIFIED"]))
    expect(c.channels.phone).toMatchObject({ connectivity: "NOT_VERIFIED", whatsapp: "NOT_VERIFIED" })
  })

  it("a website timeout is inconclusive; only an invalid URL / missing domain makes it unusable", () => {
    const score = (status: "REACHABLE" | "INCONCLUSIVE" | "DOMAIN_NOT_FOUND" | null) =>
      assessContactability({ phoneChecks: [], website: "https://x.example", websiteCheck: status ? { status } : null, emails: [], socialLinks: [] }).score
    expect(score("REACHABLE")).toBe(30)
    expect(score("INCONCLUSIVE")).toBe(18)
    expect(score(null)).toBe(18)
    expect(score("DOMAIN_NOT_FOUND")).toBe(0)
  })

  it("classifies website checks conservatively", async () => {
    const ok = { url: "", status: 200, contentType: "text/html", body: "" }
    const get = (byPath: (u: string) => Promise<typeof ok>) => ({ get: byPath, now: NOW })
    expect((await checkWebsite("https://shop.example", get(async () => ok))).status).toBe("REACHABLE")
    expect((await checkWebsite("https://shop.example", get(async (u) => (u.endsWith("robots.txt") ? { ...ok, status: 404 } : { ...ok, status: 403 })))).status).toBe("INCONCLUSIVE")
    expect(await checkWebsite("https://shop.example", get(async (u) => { if (u.endsWith("robots.txt")) throw new SafeFetchError("x", "TIMEOUT"); throw new SafeFetchError("timeout", "TIMEOUT") }))).toMatchObject({ status: "INCONCLUSIVE", detail: "TIMEOUT" })
    expect(await checkWebsite("https://gone.example", get(async () => { throw new SafeFetchError("getaddrinfo ENOTFOUND", "NETWORK", "ENOTFOUND") }))).toMatchObject({ status: "DOMAIN_NOT_FOUND" })
    expect(await checkWebsite("https://shop.example", get(async (u) => (u.endsWith("robots.txt") ? { ...ok, body: "User-agent: *\nDisallow: /" } : ok)))).toMatchObject({ status: "INCONCLUSIVE", detail: "ROBOTS_DISALLOWED" })
    expect((await checkWebsite("https://shop.example", get(async () => ({ ...ok, status: 503 })))).status).toBe("INCONCLUSIVE")
    let called = false
    const spy = get(async () => { called = true; return ok })
    expect((await checkWebsite("not a url", spy)).status).toBe("INVALID_URL")
    expect((await checkWebsite("ftp://shop.example", spy)).status).toBe("INVALID_URL")
    expect((await checkWebsite("http://127.0.0.1/admin", spy)).status).toBe("BLOCKED_UNSAFE")
    expect((await checkWebsite("http://localhost", spy)).status).toBe("BLOCKED_UNSAFE")
    expect((await checkWebsite("http://shop.example:8080", spy)).status).toBe("BLOCKED_UNSAFE")
    expect(called).toBe(false)
    // A redirect into a private network is blocked by safeGet at the hop.
    expect(classifyFetchError(new SafeFetchError("blocked address", "BLOCKED")).status).toBe("BLOCKED_UNSAFE")
    expect(classifyFetchError(new SafeFetchError("connect ECONNREFUSED", "NETWORK", "ECONNREFUSED")).status).toBe("INCONCLUSIVE")
  })
})

describe("targeting match", () => {
  const q = { categoryKey: "restaurants", governorateKey: "cairo", cityKey: "cairo-city", districtKey: "nasr-city", keywords: null }
  const b = { displayName: "مطعم السمك", rawCategories: ["Restaurant"], categoryKey: "restaurants", categoryFromQuery: false, governorateKey: "cairo", cityKey: "cairo-city", districtKey: "nasr-city", geoFromQuery: false }

  it("scores category, area and keywords separately with reasons", () => {
    expect(assessMatch(b, q)).toMatchObject({ score: 100, reasons: ["CATEGORY_MATCH", "LOCATION_MATCH"] })
    expect(assessMatch({ ...b, categoryFromQuery: true }, q).parts.category).toBe(25)
    expect(assessMatch({ ...b, categoryKey: "clinics" }, q)).toMatchObject({ reasons: expect.arrayContaining(["CATEGORY_DIFFERENT"]) })
    expect(assessMatch({ ...b, governorateKey: "giza" }, q)).toMatchObject({ parts: { location: 0 }, reasons: expect.arrayContaining(["OUTSIDE_GOVERNORATE"]) })
    expect(assessMatch({ ...b, geoFromQuery: true }, q).parts.location).toBe(20)
    expect(assessMatch(b, { ...q, keywords: "سمك" }).reasons).toContain("KEYWORD_MATCH")
    expect(assessMatch(b, { ...q, keywords: "بيتزا" })).toMatchObject({ parts: { keywords: 10 }, reasons: expect.arrayContaining(["KEYWORD_NOT_IN_NAME"]) })
  })
})
