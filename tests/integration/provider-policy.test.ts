import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { PUBLIC_BUSINESS_DATA_LABEL } from "@/server/public/confidential"
import { randomUUID } from "crypto"
import { prisma } from "@/server/db"
import { createSearchJob, retrySearchJob } from "@/server/search/service"
import { processSearchJob } from "@/server/discovery/processJob"
import { listJobResults } from "@/server/search/results"
import { updatePolicy, updateProvider, rollbackPolicy } from "@/server/providers/admin"
import { getAdapter } from "@/server/providers/registry"
import type { FilterKey, FilterSupport } from "@/server/providers/types"
import { createUser, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

const Q = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
const noSleep = async () => {}
const run = async (jobId: string, fetchImpl?: typeof fetch) => {
  await processSearchJob(jobId, { workerId: "t", sleep: noSleep, ...(fetchImpl ? { fetchImpl } : {}) })
  return prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
}
const LOCAL_ALL: Partial<Record<FilterKey, FilterSupport>> = { minRating: "LOCAL", minReviews: "LOCAL", statuses: "LOCAL", verified: "LOCAL", excludeTerms: "LOCAL", includeTerms: "LOCAL" }
const CONFIRM = { confirm: true, reason: "test" }

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await usePrimary("mock")
  getAdapter("mock")!.capabilities.filterSupport = LOCAL_ALL
})

afterEach(() => {
  delete process.env.OUTSCRAPER_API_KEY
  delete process.env.OUTSCRAPER_POLL_MS
})

async function storedBusiness(primarySource: string, name: string) {
  return prisma.business.create({
    data: {
      uid: randomUUID(), displayName: name, normalizedName: name, categoryKey: "restaurants", rawCategories: [], governorateKey: "cairo",
      phones: ["+201000000001"], emails: [], socialLinks: [], primarySource, reuseAllowed: true, exportAllowed: true, status: "ACTIVE", isDemo: false,
    },
  })
}

describe("Outscraper-only routing", () => {
  it("a retired provider can't be the primary, and nothing falls back to another source", async () => {
    await prisma.sourceProvider.update({ where: { key: "yellowpages_eg" }, data: { enabled: true, rightsStatus: "APPROVED" } })
    await usePrimary("yellowpages_eg", ["mock"]) // legacy stored config
    const u = await createUser({ credits: 10 })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" })
    expect(behaviors.mock.calls).toBe(0)
    expect(await prisma.searchJob.count()).toBe(0)
  })

  it("admin can't route to or re-enable a retired provider, nor set fallbacks; rollbacks drop old fallbacks", async () => {
    const admin = await createUser({ role: "ADMIN" })
    const actor = { id: admin.id, role: "ADMIN" as const }
    await expect(updatePolicy(actor, { primaryProviderKey: "yellowpages_eg" }, CONFIRM)).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    await expect(updatePolicy(actor, { fallbackChain: ["mock"] }, CONFIRM)).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    await expect(updateProvider(actor, "yellowpages_eg", { enabled: true }, CONFIRM)).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
    // A stored version that still had a fallback is restored WITHOUT it.
    const v = await updatePolicy(actor, { useCacheFirst: false }, CONFIRM)
    await prisma.routingPolicyVersion.updateMany({ where: { version: v.version }, data: { snapshot: { primaryProviderKey: "mock", fallbackChain: ["mock"], mode: "MANUAL_PRIMARY" } } })
    const restored = await rollbackPolicy(actor, v.version, "back")
    expect(restored.fallbackChain).toEqual([])
  })

  it("a job queued before the switch never calls the retired provider (and charges nothing)", async () => {
    const u = await createUser({ credits: 5 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 3 }, key())
    const snap = job.providerSnapshot as { chain: { key: string; adapterKey: string; name: string }[] }
    const legacy = { ...snap, chain: snap.chain.map((c) => (c.key === "mock" ? { ...c, key: "yellowpages_eg", adapterKey: "yellowpages_eg", name: "Yellow Pages" } : c)) }
    await prisma.searchJob.update({ where: { id: job.id }, data: { providerSnapshot: legacy } })
    const done = await run(job.id)
    expect(done).toMatchObject({ fulfilledCount: 0, actualCharged: 0, releasedCredits: 3 })
    expect(await prisma.searchJobEvent.count({ where: { jobId: job.id, type: "PROVIDER_SKIPPED", message: { contains: "اتوقف نهائيًا" } } })).toBe(1)
    expect(behaviors.mock.calls).toBe(0)
  })

  it("the cache never re-serves records from retired sources", async () => {
    await storedBusiness("yellowpages_eg", "مطعم من الصفحات الصفراء")
    const licensed = await storedBusiness("owner_import", "مطعم من قاعدة مرخّصة")
    behaviors.mock.pages = [[]]
    const u = await createUser({ credits: 5 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())
    await run(job.id)
    const delivered = await prisma.searchResult.findMany({ where: { searchJobId: job.id }, select: { businessId: true } })
    expect(delivered.map((d) => d.businessId)).toEqual([licensed.id])
  })

  it("purchased leads from a retired source stay readable", async () => {
    behaviors.mock.pages = [[biz()]]
    const u = await createUser({ credits: 5 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 1 }, key())
    await run(job.id)
    const r = await prisma.searchResult.findFirstOrThrow({ where: { searchJobId: job.id } })
    await prisma.business.update({ where: { id: r.businessId }, data: { primarySource: "yellowpages_eg" } }) // as bought before the switch
    const page = await listJobResults(u.id, job.id, {})
    expect(page.items).toHaveLength(1)
    // Still delivered and unlocked; customers see the kind of data, never the vendor.
    expect(page.items[0]).toMatchObject({ source: PUBLIC_BUSINESS_DATA_LABEL, visibility: "UNLOCKED" })
    expect(page.items[0].phones[0]).not.toContain("•")
  })
})

describe("lead filters (local post-filter)", () => {
  it("hard filter: excludes known failures, keeps unknown unless excludeUnknown", async () => {
    const u = await createUser({ credits: 20 })
    behaviors.mock.pages = [[biz({ attributes: { rating: 4.6 } }), biz({ attributes: { rating: 3.1 } }), biz({})]]
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 3, filters: { minRating: 4 } }, key())).id)
    expect(job).toMatchObject({ fulfilledCount: 2, actualCharged: 2, releasedCredits: 1 })
    expect((job.providerMetrics as { filteredOut: number }).filteredOut).toBe(1)

    behaviors.mock.pages = [[biz({ attributes: { rating: 4.6 } }), biz({ attributes: { rating: 3.1 } }), biz({})]]
    const strict = await run((await createSearchJob(u.id, { ...Q, requestedCount: 3, filters: { minRating: 4, excludeUnknown: true } }, key())).id)
    expect(strict.fulfilledCount).toBe(1)
  })

  it("preferences only reorder: a website-first preference delivers the business with a site", async () => {
    const u = await createUser({ credits: 5 })
    behaviors.mock.pages = [[biz({ website: null }), biz({ website: "https://with-site.example" })]]
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 1, filters: { preferWebsite: true } }, key())).id)
    const r = await prisma.searchResult.findFirstOrThrow({ where: { searchJobId: job.id }, include: { business: true } })
    expect(r.business.website).toBe("https://with-site.example")
  })

  it("a filter the source can't honour refuses the job instead of being ignored", async () => {
    getAdapter("mock")!.capabilities.filterSupport = {}
    const u = await createUser({ credits: 5 })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 1, filters: { minRating: 4 } }, key())).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: { unsupportedFilters: ["minRating"] },
    })
    expect(await prisma.searchJob.count()).toBe(0)
  })

  it("caps the extra source records a strict filter can pull (cost), with an honest ending", async () => {
    const u = await createUser({ credits: 5 })
    const failing = () => Array.from({ length: 4 }, () => biz({ attributes: { rating: 1 } }))
    behaviors.mock.pages = [failing(), failing(), failing(), failing()]
    const job = await run((await createSearchJob(u.id, { ...Q, requestedCount: 2, filters: { minRating: 4 } }, key())).id)
    // requestedCount 2 × postFilterMaxFactor 3 = 6 source records max → stops after the 2nd page.
    expect(behaviors.mock.calls).toBe(2)
    expect(job).toMatchObject({ fulfilledCount: 0, actualCharged: 0, releasedCredits: 2, errorCode: "FILTERS_TOO_STRICT" })
  })

  it("a retry keeps the same filters", async () => {
    const u = await createUser({ credits: 10 })
    behaviors.mock.pages = [[biz({ attributes: { rating: 4.5 } })]]
    const first = await run((await createSearchJob(u.id, { ...Q, requestedCount: 3, filters: { minRating: 4, excludeTerms: ["كافيه"] } }, key())).id)
    expect(first.status).toBe("PARTIAL")
    const again = await retrySearchJob(u.id, first.id, key())
    expect((again.filters as { filters?: unknown }).filters).toEqual({ minRating: 4, excludeTerms: ["كافيه"] })
  })
})

describe("Outscraper through the worker", () => {
  it("a worker retry resumes the same paid task — one submission, billed once", async () => {
    process.env.OUTSCRAPER_API_KEY = "test-key"
    process.env.OUTSCRAPER_POLL_MS = "5"
    await prisma.sourceProvider.update({
      where: { key: "outscraper" },
      data: { enabled: true, rightsStatus: "APPROVED", timeoutMs: 30, retryCount: 1, rateLimitPerMinute: 0 },
    })
    await usePrimary("outscraper")
    let posts = 0
    let gets = 0
    const place = (i: number) => ({ name: `Outscraper place ${i}`, place_id: `place-${i}-${randomUUID()}`, phone: `+20 2 2222 00${10 + i}`, full_address: "مدينة نصر، القاهرة", category: "Restaurant", rating: 4.2, reviews: 12, business_status: "OPERATIONAL" })
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url)
      if ((init?.method ?? "GET") === "POST" && u.endsWith("/google-maps-search")) {
        posts++
        return new Response(JSON.stringify({ id: "task-1", status: "Pending" }), { status: 202 })
      }
      gets++
      // 1st poll: still pending → attempt 1 times out (30 ms); the retry's poll succeeds.
      const body = gets < 2 ? { id: "task-1", status: "Pending" } : { id: "task-1", status: "Success", data: [[place(1), place(2)]] }
      return new Response(JSON.stringify(body), { status: 200 })
    }) as typeof fetch
    const u = await createUser({ credits: 5 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())
    const done = await run(job.id, fetchImpl)
    expect(posts).toBe(1)
    expect(done).toMatchObject({ fulfilledCount: 2, actualCharged: 2 })
    const billed = await prisma.providerCostEvent.aggregate({ where: { searchJobId: job.id, providerKey: "outscraper" }, _sum: { rawCount: true } })
    expect(billed._sum.rawCount).toBe(2)
  })
})
