import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { randomUUID } from "crypto"
import { prisma } from "@/server/db"
import { createSearchJob } from "@/server/search/service"
import { processSearchJob, type ProcessOptions } from "@/server/discovery/processJob"
import { listJobResults } from "@/server/search/results"
import { getAdapter } from "@/server/providers/registry"
import type { FilterKey, FilterSupport } from "@/server/providers/types"
import type { WebsiteCheck } from "@/server/validation/website"
import { createUser, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary as setPrimaryProvider } from "./mockProvider"

const Q = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
const noSleep = async () => {}
const LOCAL_ALL: Partial<Record<FilterKey, FilterSupport>> = { minRating: "LOCAL", minReviews: "LOCAL", statuses: "LOCAL", verified: "LOCAL", excludeTerms: "LOCAL", includeTerms: "LOCAL" }

async function run(jobId: string, extra: Partial<ProcessOptions> = {}) {
  await processSearchJob(jobId, { workerId: "t", sleep: noSleep, ...extra })
  return prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
}
async function searchConfig(value: Record<string, string | number | boolean>) {
  await prisma.adminConfig.upsert({ where: { key: "search" }, create: { key: "search", value }, update: { value } })
}
const metricsOf = (j: { providerMetrics: unknown }) => j.providerMetrics as { exclusions: Record<string, number>; lowerConfidence: number; reviewChecks: Record<string, number>; filteredOut: number }
const results = (jobId: string) => prisma.searchResult.findMany({ where: { searchJobId: jobId }, include: { business: true }, orderBy: { position: "asc" } })

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await setPrimaryProvider("mock")
  getAdapter("mock")!.capabilities.filterSupport = LOCAL_ALL
})

afterEach(() => {
  delete process.env.OUTSCRAPER_API_KEY
  delete process.env.OUTSCRAPER_POLL_MS
})

describe("business status handling", () => {
  it("excludes confirmed closures (kept for history) and temporary closures; a missing status is delivered as lower confidence", async () => {
    const closed = biz({ attributes: { businessStatus: "CLOSED_PERMANENTLY" }, permanentlyClosed: true })
    behaviors.mock.pages = [[biz({ attributes: { businessStatus: "OPERATIONAL" } }), closed, biz({ attributes: { businessStatus: "CLOSED_TEMPORARILY" } }), biz({})]]
    const u = await createUser({ credits: 10 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 4 }, key())).id)
    expect(job).toMatchObject({ fulfilledCount: 2, actualCharged: 2, releasedCredits: 2 })
    expect(metricsOf(job)).toMatchObject({ exclusions: { PERMANENTLY_CLOSED: 1, TEMPORARILY_CLOSED: 1 }, lowerConfidence: 1 })

    // The closed place is retained (dedupe/history) but never delivered.
    const kept = await prisma.business.findFirstOrThrow({ where: { displayName: closed.name } })
    expect(kept).toMatchObject({ status: "CLOSED", operatingStatus: "permanently_closed", activityConfidence: "confirmed_closed" })

    const [operational, unknown] = await results(job.id)
    expect(operational).toMatchObject({ qualityTier: "PRIMARY", activityConfidence: "medium_confidence", contactabilityScore: 35 })
    expect(operational.business).toMatchObject({ operatingStatus: "operational", operatingStatusSource: "mock" })
    expect(operational.matchScore).toBeGreaterThan(50)
    // Missing status: unknown — not closed, not written as a status.
    expect(unknown).toMatchObject({ qualityTier: "LOWER_CONFIDENCE", activityConfidence: "uncertain" })
    expect(unknown.business.operatingStatus).toBeNull()
    expect(unknown.business.status).toBe("ACTIVE")
    expect(unknown.business.phoneChecks).toEqual([expect.objectContaining({ syntax: "VALID", lineType: "mobile", connectivity: "NOT_VERIFIED", whatsapp: "NOT_VERIFIED" })])

    const page = await listJobResults(u.id, job.id, {})
    expect(page.items[1].quality).toMatchObject({ tier: "LOWER_CONFIDENCE", activity: "uncertain", activityReasons: expect.arrayContaining(["STATUS_UNKNOWN"]) })
    expect(page.items[0].quality.contactReasons).toEqual(expect.arrayContaining(["PHONE_CONNECTIVITY_NOT_VERIFIED"]))
  })

  it("the customer can include temporarily closed businesses (labelled for review)", async () => {
    behaviors.mock.pages = [[biz({ attributes: { businessStatus: "CLOSED_TEMPORARILY" } })]]
    const u = await createUser({ credits: 5 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 1, filters: { includeTemporarilyClosed: true } }, key())).id)
    expect(job.fulfilledCount).toBe(1)
    const [r] = await results(job.id)
    expect(r).toMatchObject({ activityConfidence: "needs_review", qualityTier: "LOWER_CONFIDENCE" })
  })

  it("a higher activity minimum excludes with a reason, never silently", async () => {
    behaviors.mock.pages = [[biz({ attributes: { businessStatus: "OPERATIONAL", reviewCount: 40 } }), biz({})]]
    const u = await createUser({ credits: 5 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 2, filters: { minActivity: "high" } }, key())).id)
    expect(job).toMatchObject({ fulfilledCount: 0, actualCharged: 0, releasedCredits: 2 })
    expect(metricsOf(job)).toMatchObject({ exclusions: { ACTIVITY_BELOW_MIN: 2 }, filteredOut: 2 })
  })

  it("a lead bought before it closed stays in history; it is never delivered again, nor duplicated", async () => {
    const placeId = `place-${randomUUID()}`
    const u = await createUser({ credits: 10 })
    behaviors.mock.pages = [[biz({ externalId: placeId, name: "مطعم الحسين", attributes: { businessStatus: "OPERATIONAL" } })]]
    const first = await run((await createSearchJob(u.id, { ...Q, requestedCount: 1 }, key())).id)
    expect(first.fulfilledCount).toBe(1)

    behaviors.mock.pages = [[biz({ externalId: placeId, name: "مطعم الحسين", attributes: { businessStatus: "CLOSED_PERMANENTLY" }, permanentlyClosed: true })]]
    const other = await createUser({ credits: 5 })
    const second = await run((await createSearchJob(other.id, { ...Q, requestedCount: 1 }, key())).id)
    expect(second).toMatchObject({ fulfilledCount: 0, actualCharged: 0 })
    expect(await prisma.business.count({ where: { displayName: "مطعم الحسين" } })).toBe(1)
    expect((await prisma.business.findFirstOrThrow({ where: { displayName: "مطعم الحسين" } })).status).toBe("CLOSED")
    const history = await listJobResults(u.id, first.id, {})
    expect(history.items).toHaveLength(1)
    expect(history.items[0].visibility).toBe("UNLOCKED")

    // Reported open again: the record reopens, but the original buyer is not charged twice.
    behaviors.mock.pages = [[biz({ externalId: placeId, name: "مطعم الحسين", attributes: { businessStatus: "OPERATIONAL" } })]]
    const third = await run((await createSearchJob(u.id, { ...Q, requestedCount: 1 }, key())).id)
    expect(third).toMatchObject({ fulfilledCount: 0, actualCharged: 0 })
    expect(third.duplicateCount).toBe(1)
    expect((await prisma.business.findFirstOrThrow({ where: { displayName: "مطعم الحسين" } })).status).toBe("ACTIVE")
  })
})

describe("website reachability (injected checker)", () => {
  it("a timeout is inconclusive and a missing domain makes only the website unusable — neither closes the lead", async () => {
    await searchConfig({ websiteCheckEnabled: true })
    const checks: Record<string, WebsiteCheck["status"]> = { "https://slow.example": "INCONCLUSIVE", "https://gone.example": "DOMAIN_NOT_FOUND", "https://up.example": "REACHABLE" }
    const checkWebsite = async (url: string): Promise<WebsiteCheck> => ({ status: checks[url], detail: checks[url] === "INCONCLUSIVE" ? "TIMEOUT" : checks[url], checkedAt: new Date().toISOString() })
    behaviors.mock.pages = [[
      biz({ website: "https://slow.example" }),
      biz({ website: "https://gone.example" }),
      biz({ website: "https://up.example", attributes: { businessStatus: "OPERATIONAL", reviewCount: 25 } }),
    ]]
    const u = await createUser({ credits: 5 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 3, filters: { checkWebsites: true } }, key())).id, { checkWebsite })
    expect(job.fulfilledCount).toBe(3)
    const rows = await results(job.id)
    const by = (site: string) => rows.find((r) => r.business.website?.startsWith(site))!
    expect(by("https://slow")).toMatchObject({ contactabilityScore: 53, activityConfidence: "uncertain" })
    expect(by("https://slow").business).toMatchObject({ websiteCheckStatus: "INCONCLUSIVE", websiteCheckDetail: "TIMEOUT", status: "ACTIVE" })
    expect(by("https://gone")).toMatchObject({ contactabilityScore: 35, activityConfidence: "uncertain" })
    expect(by("https://gone").business.status).toBe("ACTIVE")
    // Operational + listing engagement + reachable site → high confidence.
    expect(by("https://up")).toMatchObject({ activityConfidence: "high_confidence", contactabilityScore: 65, qualityTier: "PRIMARY" })
  })
})

describe("review recency through Outscraper (mocked HTTP)", () => {
  const recent = Math.floor(Date.now() / 1000) - 10 * 86400
  const place = (id: string, extra: Record<string, unknown> = {}) => ({ name: `Outscraper ${id}`, place_id: id, phone: "+20 10 0123 45" + String(Math.floor(Math.random() * 90) + 10), full_address: "مدينة نصر، القاهرة", category: "Restaurant", ...extra })

  async function switchToOutscraper(cfg: Record<string, unknown>) {
    process.env.OUTSCRAPER_API_KEY = "test-key"
    process.env.OUTSCRAPER_POLL_MS = "5"
    await prisma.sourceProvider.update({ where: { key: "outscraper" }, data: { enabled: true, rightsStatus: "APPROVED", timeoutMs: 2000, retryCount: 0, rateLimitPerMinute: 0 } })
    await setPrimaryProvider("outscraper")
    await searchConfig({ reviewRecencyEnabled: true, ...cfg })
  }

  function vendor(places: Record<string, unknown>[], reviews: (ids: string[]) => Response) {
    const calls = { search: 0, reviews: [] as string[][] }
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = new URL(String(url))
      if ((init?.method ?? "GET") === "POST" && u.pathname.endsWith("/google-maps-search")) {
        calls.search++
        return new Response(JSON.stringify({ id: "s1", status: "Success", data: [places] }), { status: 200 })
      }
      if (u.pathname.endsWith("/google-maps-reviews")) {
        const ids = u.searchParams.getAll("query")
        calls.reviews.push(ids)
        expect(u.searchParams.get("sort")).toBe("newest")
        expect(Number(u.searchParams.get("reviewsLimit"))).toBeGreaterThan(0)
        return reviews(ids)
      }
      return new Response("{}", { status: 404 })
    }) as typeof fetch
    return { fetchImpl, calls }
  }

  it("checks only uncertain leads, stores the newest review date, and reuses it instead of paying again", async () => {
    await switchToOutscraper({})
    const [a, b, c] = [`A-${randomUUID()}`, `B-${randomUUID()}`, `C-${randomUUID()}`]
    const places = [place(a), place(b), place(c, { business_status: "OPERATIONAL" })]
    const v = vendor(places, () =>
      new Response(JSON.stringify({ id: "r1", status: "Success", data: [{ place_id: a, reviews: 10, reviews_data: [{ review_timestamp: recent }] }, { place_id: b, reviews: 0, reviews_data: [] }] }), { status: 200 }),
    )
    const u = await createUser({ credits: 10 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 3, filters: { checkReviewRecency: true } }, key())).id, { fetchImpl: v.fetchImpl })
    expect(job.fulfilledCount).toBe(3)
    // Only the two places without a status were checked, in ONE batched request.
    expect(v.calls.reviews).toHaveLength(1)
    expect(v.calls.reviews[0].sort()).toEqual([a, b].sort())

    const rows = await results(job.id)
    const of = (id: string) => rows.find((r) => r.business.displayName === `Outscraper ${id}`)!
    expect(of(a)).toMatchObject({ activityConfidence: "medium_confidence", qualityTier: "PRIMARY" })
    expect(of(a).business).toMatchObject({ reviewCheckStatus: "FOUND", reviewEvidenceSource: "outscraper:google-maps-reviews" })
    expect(of(a).business.latestReviewAt?.getTime()).toBe(recent * 1000)
    expect(of(b)).toMatchObject({ activityConfidence: "uncertain", qualityTier: "LOWER_CONFIDENCE" })
    expect(of(b).business).toMatchObject({ reviewCheckStatus: "NO_REVIEWS_FOUND", latestReviewAt: null })
    expect(of(c)).toMatchObject({ activityConfidence: "medium_confidence" })
    expect(of(c).business.reviewCheckStatus).toBeNull()

    const usage = await prisma.providerCostEvent.findFirstOrThrow({ where: { searchJobId: job.id, note: "google-maps-reviews" } })
    // 1 returned review + "no reviews consumes one review" → 2; never counted as places.
    expect(usage).toMatchObject({ detailCalls: 2, enrichmentCalls: 2, rawCount: 0 })

    // Same places for another customer: the stored check is reused (no second paid review request).
    const other = await createUser({ credits: 10 })
    const again = await run((await createSearchJob(other.id, { ...Q, requestedCount: 3, filters: { checkReviewRecency: true } }, key())).id, { fetchImpl: v.fetchImpl })
    expect(again.fulfilledCount).toBe(3)
    expect(v.calls.reviews).toHaveLength(1)
    expect((await results(again.id)).find((r) => r.business.displayName === `Outscraper ${a}`)?.activityConfidence).toBe("medium_confidence")
  })

  it("a failed review request never rejects leads — it is recorded as FAILED and the other evidence decides", async () => {
    await switchToOutscraper({})
    const ids = [`F1-${randomUUID()}`, `F2-${randomUUID()}`]
    const v = vendor(ids.map((id) => place(id)), () => new Response("{}", { status: 500 }))
    const u = await createUser({ credits: 5 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 2, filters: { checkReviewRecency: true } }, key())).id, { fetchImpl: v.fetchImpl })
    expect(job).toMatchObject({ status: "COMPLETED", fulfilledCount: 2 })
    const rows = await results(job.id)
    expect(rows.map((r) => r.business.reviewCheckStatus)).toEqual(["FAILED", "FAILED"])
    expect(rows.map((r) => r.activityConfidence)).toEqual(["uncertain", "uncertain"])
    expect(await prisma.searchJobEvent.count({ where: { jobId: job.id, type: "REVIEW_CHECK_FAILED" } })).toBe(1)
    expect(metricsOf(job).reviewChecks).toMatchObject({ FAILED: 2 })
  })

  it("the per-job cap limits paid checks; the rest are skipped (not rejected)", async () => {
    await switchToOutscraper({ reviewMaxChecksPerJob: 1 })
    const ids = [`K1-${randomUUID()}`, `K2-${randomUUID()}`]
    const v = vendor(ids.map((id) => place(id)), (q) => new Response(JSON.stringify({ status: "Success", data: q.map((id) => ({ place_id: id, reviews: 0, reviews_data: [] })) }), { status: 200 }))
    const u = await createUser({ credits: 5 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 2, filters: { checkReviewRecency: true } }, key())).id, { fetchImpl: v.fetchImpl })
    expect(job.fulfilledCount).toBe(2)
    expect(v.calls.reviews).toEqual([[expect.any(String)]])
    expect(metricsOf(job).reviewChecks).toMatchObject({ SKIPPED: 1, NO_REVIEWS_FOUND: 1 })
    expect(await prisma.searchJobEvent.count({ where: { jobId: job.id, type: "REVIEW_CHECK_SKIPPED" } })).toBe(1)
  })

  it("the free review allowance is respected when no review price is configured", async () => {
    await switchToOutscraper({ reviewFreeQuotaPerMonth: 0 })
    const v = vendor([place(`Q-${randomUUID()}`)], () => new Response("{}", { status: 500 }))
    const u = await createUser({ credits: 5 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 1, filters: { checkReviewRecency: true } }, key())).id, { fetchImpl: v.fetchImpl })
    expect(job.fulfilledCount).toBe(1)
    expect(v.calls.reviews).toHaveLength(0)
    expect(metricsOf(job).reviewChecks).toMatchObject({ SKIPPED: 1 })
  })
})
