import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { randomUUID } from "crypto"
import { NextRequest } from "next/server"
import { prisma } from "@/server/db"
import { createSearchJob, estimateSearch } from "@/server/search/service"
import { processSearchJob } from "@/server/discovery/processJob"
import { jobQualityReport } from "@/server/quality/report"
import { calibrationReport, recordQualityReview, sampleLeads } from "@/server/quality/calibration"
import { getConfig } from "@/server/config/adminConfig"
import { getAdapter } from "@/server/providers/registry"
import { createUser, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary as setPrimaryProvider } from "./mockProvider"

const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }))
vi.mock("next-auth", async (orig) => ({ ...(await orig<typeof import("next-auth")>()), getServerSession: vi.fn(async () => session.current) }))

const Q = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
const SECRET = "sk-live-DO-NOT-LEAK-1234567890"
const run = async (jobId: string) => {
  await processSearchJob(jobId, { workerId: "t", sleep: async () => {} })
  return prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
}
async function searchConfig(value: Record<string, string | number | boolean>) {
  await prisma.adminConfig.upsert({ where: { key: "search" }, create: { key: "search", value }, update: { value } })
}
const req = (url: string, init?: RequestInit) => new NextRequest(new URL(url, "http://localhost:3000"), init as never)
const params = <T>(p: T) => ({ params: Promise.resolve(p) })

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await setPrimaryProvider("mock")
  getAdapter("mock")!.capabilities.filterSupport = { statuses: "LOCAL", minRating: "LOCAL", minReviews: "LOCAL", verified: "LOCAL", excludeTerms: "LOCAL", includeTerms: "LOCAL" }
  session.current = null
  process.env.OUTSCRAPER_API_KEY = SECRET
})
afterEach(() => delete process.env.OUTSCRAPER_API_KEY)

describe("provider capability restrictions for research depth", () => {
  it("a check that isn't available refuses the campaign instead of being ignored", async () => {
    const u = await createUser({ credits: 10 })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 1, filters: { checkReviewRecency: true } }, key())).rejects.toMatchObject({ code: "VALIDATION_FAILED", details: { unsupportedFilters: ["reviewRecency"] } })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 1, filters: { checkWebsites: true } }, key())).rejects.toMatchObject({ details: { unsupportedFilters: ["websiteCheck"] } })
    expect(await prisma.searchJob.count()).toBe(0)
  })

  it("availability follows admin flags and the source: review recency needs Outscraper", async () => {
    const u = await createUser({ credits: 10 })
    await searchConfig({ reviewRecencyEnabled: true, websiteCheckEnabled: true, reviewMaxChecksPerJob: 7 })
    const e = await estimateSearch(u.id, { ...Q, requestedCount: 5, filters: { checkWebsites: true } })
    expect(e.enrichment).toEqual({ reviewRecency: { available: false, maxChecksPerCampaign: 7, reviewsPerPlace: 1, extraCredits: 0 }, websiteCheck: { available: true, extraCredits: 0 } })
    expect(e.unsupportedFilters).toEqual([])
    expect(e.notes.join(" ")).toContain("فحص المواقع")

    await prisma.sourceProvider.update({ where: { key: "outscraper" }, data: { enabled: true, rightsStatus: "APPROVED" } })
    await setPrimaryProvider("outscraper")
    const o = await estimateSearch(u.id, { ...Q, requestedCount: 5, filters: { checkReviewRecency: true } })
    expect(o.enrichment.reviewRecency.available).toBe(true)
    expect(o.filterSupport.reviewRecency).toBe("ENRICHMENT")
    expect(o.notes.join(" ")).toContain("من غير كريدت إضافي")
  })
})

describe("operational-only + confirmed relaxation", () => {
  it("excludes unknown status with a reason, suggests relaxing, and only a confirmed new campaign relaxes it", async () => {
    session.current = null
    const items = [biz({ attributes: { businessStatus: "OPERATIONAL" } }), biz({}), biz({})]
    behaviors.mock.pages = [items]
    const u = await createUser({ credits: 10 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 3, filters: { excludeUnknownStatus: true } }, key())).id)
    expect(job).toMatchObject({ fulfilledCount: 1, errorCode: "INSUFFICIENT_COVERAGE" })
    expect((job.providerMetrics as { exclusions: Record<string, number> }).exclusions).toEqual({ STATUS_UNKNOWN_EXCLUDED: 2 })

    session.current = { user: { id: u.id } }
    const route = await import("@/app/api/search/jobs/[id]/route")
    const body = await (await route.GET(req(`/api/search/jobs/${job.id}`), params({ id: job.id }))).json()
    expect(body.job.relaxSuggestions).toHaveLength(1)
    const s = body.job.relaxSuggestions[0]
    expect(s).toMatchObject({ key: "excludeUnknownStatus", excluded: 2, request: { requestedCount: 2, filters: null } })
    // The finished campaign is untouched.
    expect((await prisma.searchJob.findUniqueOrThrow({ where: { id: job.id } })).filters).toMatchObject({ filters: { excludeUnknownStatus: true } })

    // The customer confirms → a new campaign; the lead already received is never charged again.
    behaviors.mock.pages = [items]
    const relaxed = await run((await createSearchJob(u.id, s.request, key())).id)
    expect(relaxed).toMatchObject({ fulfilledCount: 2, actualCharged: 2, duplicateCount: 1 })
  })
})

describe("admin quality report", () => {
  it("aggregates the pipeline without exposing contact data or secrets", async () => {
    const dupe = `dup-${randomUUID()}`
    behaviors.mock.pages = [[
      biz({ name: "مطعم سري جدا", phones: ["01011112222"], website: "https://secret-site.example", attributes: { businessStatus: "OPERATIONAL", rating: 4.2, reviewCount: 30 } }),
      biz({ attributes: { businessStatus: "CLOSED_PERMANENTLY" }, permanentlyClosed: true }),
      biz({ attributes: { businessStatus: "CLOSED_TEMPORARILY" } }),
      biz({ externalId: dupe, name: "مطعم مكرر" }),
      biz({ externalId: dupe, name: "مطعم مكرر" }),
      biz({ phones: [] }),
    ]]
    const u = await createUser({ credits: 10 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 6, requirePhone: true }, key())).id)
    const r = await jobQualityReport(job.id)
    expect(r.pipeline).toMatchObject({ sourceRecords: 6, normalized: 6, processed: 6, duplicatesRemoved: 1 })
    expect(r.excludedByReason).toMatchObject({ PERMANENTLY_CLOSED: 1, TEMPORARILY_CLOSED: 1, "UNQUALIFIED:NO_CONTACT_CHANNEL": 1 })
    expect(r.accepted).toMatchObject({ total: 2, byConfidence: { medium_confidence: 1, uncertain: 1 } })
    expect(r.availability.phone).toEqual({ count: 2, pct: 100 })
    expect(r.availability.rating).toEqual({ count: 1, pct: 50 })
    expect(r.availability.businessStatus).toEqual({ count: 1, pct: 50 })
    expect(r.phoneChecks).toMatchObject({ numbers: 2, numberPlanValid: 2, connectivityVerified: 0 })
    // Mock costs are formula estimates → no per-lead cost from them.
    expect(r.cost).toMatchObject({ basis: "estimate", perAcceptedLeadEgp: null })
    expect(r.batches.find((b) => b.provider === "mock")).toMatchObject({ kind: "search", sourceRecords: 6, accepted: 2, duplicates: 1, costBasis: "estimate" })

    const json = JSON.stringify(r)
    expect(json).not.toContain("مطعم سري جدا")
    expect(json).not.toContain("1011112222")
    expect(json).not.toContain("secret-site")
    expect(json).not.toContain(SECRET)
  })

  it("cost per accepted lead appears only with vendor-reported cost", async () => {
    behaviors.mock.pages = [[biz(), biz()]]
    const u = await createUser({ credits: 10 })
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())).id)
    const events = await prisma.providerCostEvent.findMany({ where: { searchJobId: job.id, kind: "USAGE" } })
    await prisma.providerCostEvent.updateMany({ where: { searchJobId: job.id, kind: "USAGE" }, data: { note: "vendor-reported", costEgp: 3 } })
    const total = 3 * events.length
    expect((await jobQualityReport(job.id)).cost).toMatchObject({ basis: "vendor-reported", totalEgp: total, perAcceptedLeadEgp: total / 2 })
  })
})

describe("permissions", () => {
  it("clients never reach admin quality endpoints; operators read aggregates but can't sample or judge", async () => {
    behaviors.mock.pages = [[biz()]]
    const client = await createUser({ credits: 5 })
    const job = await run((await createSearchJob(client.id, { ...Q, requestedCount: 1 }, key())).id)
    const operator = await createUser({ role: "OPERATOR" })
    const admin = await createUser({ role: "ADMIN" })
    const overview = await import("@/app/api/admin/quality/route")
    const report = await import("@/app/api/admin/quality/jobs/[id]/route")
    const sample = await import("@/app/api/admin/quality/sample/route")
    const reviews = await import("@/app/api/admin/quality/reviews/route")
    const calib = await import("@/app/api/admin/quality/calibration/route")
    const post = () => reviews.POST(req("/api/admin/quality/reviews", { method: "POST", body: JSON.stringify({}) }), params({}))

    expect((await overview.GET(req("/api/admin/quality"), params({}))).status).toBe(401)
    session.current = { user: { id: client.id } }
    expect((await overview.GET(req("/api/admin/quality"), params({}))).status).toBe(403)
    expect((await report.GET(req(`/api/admin/quality/jobs/${job.id}`), params({ id: job.id }))).status).toBe(403)
    expect((await sample.GET(req("/api/admin/quality/sample"), params({}))).status).toBe(403)
    expect((await post()).status).toBe(403)
    expect((await calib.GET(req("/api/admin/quality/calibration"), params({}))).status).toBe(403)

    session.current = { user: { id: operator.id } }
    expect((await report.GET(req(`/api/admin/quality/jobs/${job.id}`), params({ id: job.id }))).status).toBe(200)
    expect((await calib.GET(req("/api/admin/quality/calibration"), params({}))).status).toBe(200)
    expect((await sample.GET(req("/api/admin/quality/sample"), params({}))).status).toBe(403)
    expect((await post()).status).toBe(403)

    session.current = { user: { id: admin.id } }
    const s = await sample.GET(req("/api/admin/quality/sample?pool=ACCEPTED&size=5"), params({}))
    expect(s.status).toBe(200)
    expect((await s.text()).includes(SECRET)).toBe(false)
    expect((await post()).status).toBe(400) // validation, not a crash
  })
})

describe("manual calibration workflow", () => {
  it("records judgements with a server-side prediction snapshot, once each, and never changes thresholds", async () => {
    behaviors.mock.pages = [[biz({ attributes: { businessStatus: "OPERATIONAL" } }), biz({}), biz({ attributes: { businessStatus: "CLOSED_PERMANENTLY" }, permanentlyClosed: true })]]
    const u = await createUser({ credits: 10 })
    await run((await createSearchJob(u.id, { ...Q, requestedCount: 3 }, key())).id)
    const admin = await createUser({ role: "ADMIN" })
    const actor = { id: admin.id, role: "ADMIN" }
    const before = await getConfig("search")

    const accepted = await sampleLeads({ pool: "ACCEPTED", size: 10 })
    expect(accepted).toHaveLength(2)
    const closed = await sampleLeads({ pool: "CLOSED", size: 10 })
    expect(closed).toHaveLength(1)
    expect(closed[0].predicted.activityConfidence).toBe("confirmed_closed")

    const a = accepted[0]
    // A client can't smuggle its own "prediction" in.
    await expect(recordQualityReview(actor, { pool: "ACCEPTED", businessId: a.businessId, searchResultId: a.searchResultId, operating: "operating", contact: "usable", reason: "called", predicted: { activityConfidence: "high_confidence" } })).rejects.toThrow()
    await expect(recordQualityReview(actor, { pool: "ACCEPTED", businessId: a.businessId, searchResultId: a.searchResultId, operating: "operating", contact: "usable", reason: "" })).rejects.toThrow()
    const row = await recordQualityReview(actor, { pool: "ACCEPTED", businessId: a.businessId, searchResultId: a.searchResultId, operating: "operating", relevant: true, duplicate: false, contact: "usable", reason: "كلمتهم ورد صاحب المحل" })
    expect(row.predicted).toMatchObject({ activityConfidence: a.predicted.activityConfidence, matchScore: a.predicted.matchScore })
    await expect(recordQualityReview(actor, { pool: "ACCEPTED", businessId: a.businessId, searchResultId: a.searchResultId, operating: "closed", contact: "unusable", reason: "again" })).rejects.toMatchObject({ code: "CONFLICT" })
    await recordQualityReview(actor, { pool: "CLOSED", businessId: closed[0].businessId, operating: "operating", contact: "not_checked", reason: "الصفحة فيها تقييم امبارح" })

    // Already-judged items leave the sample.
    expect((await sampleLeads({ pool: "ACCEPTED", size: 10 })).map((x) => x.sampleKey)).not.toContain(a.sampleKey)
    expect(await sampleLeads({ pool: "CLOSED", size: 10 })).toHaveLength(0)

    const rep = await calibrationReport({ days: 30 })
    expect(rep).toMatchObject({ calibrated: false, reviewed: { total: 2, accepted: 1, closed: 1 } })
    expect(rep.judged.falseClosure).toMatchObject({ n: 1, hits: 1, smallSample: true })
    expect(rep.judged.usableContact).toMatchObject({ n: 1, hits: 1 })
    expect(rep.thresholds).toMatchObject({ lowMatchThreshold: before.lowMatchThreshold, minContactabilityScore: before.minContactabilityScore })
    expect(await getConfig("search")).toEqual(before)
    expect(await prisma.auditLog.count({ where: { action: "QUALITY_REVIEW_RECORDED" } })).toBe(2)
  })
})
