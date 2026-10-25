import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { cancelSearchJob, createSearchJob, estimateSearch, finalizeJob, getOwnedJob } from "@/server/search/service"
import { processSearchJob, reapStaleJobs } from "@/server/discovery/processJob"
import { listJobResults, unlockResult } from "@/server/search/results"
import { reconcileWallet } from "@/server/credits/wallet"
import { addSuppression } from "@/server/suppression"
import { updatePolicy } from "@/server/providers/admin"
import { ProviderError } from "@/server/providers/types"
import { createUser, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

const Q = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
const raw = (jobId: string) => processSearchJob(jobId, { workerId: "test", sleep: async () => {} })
/** Run the worker, then return the persisted job state. */
const run = async (jobId: string) => {
  await raw(jobId)
  return prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
}
const wallet = (userId: string) => prisma.wallet.findUniqueOrThrow({ where: { userId } })

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await usePrimary("mock")
})

describe("search job lifecycle", () => {
  it("estimates and reserves the maximum, then charges only unique qualified records", async () => {
    const u = await createUser({ credits: 100 })
    const est = await estimateSearch(u.id, { ...Q, requestedCount: 20 })
    expect(est).toMatchObject({ maxCredits: 20, canAfford: true, isDemo: false, providerAvailable: true })

    const dup = biz()
    behaviors.mock.pages = [[...Array.from({ length: 13 }, () => biz()), dup, { ...dup }, { ...dup }, biz({ phones: [], website: null }), biz({ phones: [], website: null }), biz(), biz()]]
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 20 }, key())
    expect(job.reservedCredits).toBe(20)
    expect((await wallet(u.id)).availableCredits).toBe(80)

    const done = await run(job.id)
    expect(done).toMatchObject({ status: "PARTIAL", fulfilledCount: 16, actualCharged: 16, releasedCredits: 4, errorCode: "INSUFFICIENT_COVERAGE" })
    const j = await prisma.searchJob.findUniqueOrThrow({ where: { id: job.id } })
    expect(j.duplicateCount).toBe(2)
    expect(j.rejectedCount).toBe(2)
    const w = await wallet(u.id)
    expect([w.availableCredits, w.reservedCredits]).toEqual([84, 0])
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
    // One vendor call (the permitted-cache provider records its own zero-cost usage row).
    expect(await prisma.providerCostEvent.count({ where: { searchJobId: job.id, kind: "USAGE", providerKey: "mock" } })).toBe(1)
  })

  it("stops early when the requested count is reached (COMPLETED)", async () => {
    const u = await createUser({ credits: 50 })
    behaviors.mock.pages = [Array.from({ length: 30 }, () => biz()), Array.from({ length: 30 }, () => biz())]
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 10 }, key())
    const done = await run(job.id)
    expect(done).toMatchObject({ status: "COMPLETED", fulfilledCount: 10, actualCharged: 10, releasedCredits: 0 })
    expect(behaviors.mock.calls).toBe(1)
    expect(await prisma.business.count()).toBe(10) // nothing persisted beyond need
  })

  it("is idempotent on creation and never reserves twice", async () => {
    const u = await createUser({ credits: 30 })
    const k = key()
    const [a, b] = await Promise.all([createSearchJob(u.id, { ...Q, requestedCount: 10 }, k), createSearchJob(u.id, { ...Q, requestedCount: 10 }, k)])
    expect(a.id).toBe(b.id)
    expect((await wallet(u.id)).availableCredits).toBe(20)
  })

  it("refuses without enough credits and creates no job", async () => {
    const u = await createUser({ credits: 5 })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 10 }, key())).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS" })
    expect(await prisma.searchJob.count()).toBe(0)
    expect((await wallet(u.id)).availableCredits).toBe(5)
  })

  it("fails safely and releases everything when the provider errors", async () => {
    const u = await createUser({ credits: 20 })
    behaviors.mock.failWith = new ProviderError("upstream 500", "UPSTREAM", true)
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 10 }, key())
    const done = await run(job.id)
    expect(done).toMatchObject({ status: "FAILED", actualCharged: 0, releasedCredits: 10, errorCode: "PROVIDER_ERROR" })
    expect((await wallet(u.id)).availableCredits).toBe(20)
    expect(behaviors.mock.calls).toBe(2) // 1 retry
    expect((await prisma.sourceProvider.findUniqueOrThrow({ where: { key: "mock" } })).consecutiveFailures).toBe(1)
  })

  it("never falls back to another provider: a failing primary fails the job clearly and releases credits", async () => {
    await installMockProvider("mock2", { priority: 20 })
    await usePrimary("mock", ["mock2"]) // a stored fallback is ignored (single-provider policy)
    behaviors.mock.failWith = new ProviderError("auth failed", "AUTH", false)
    behaviors.mock2.pages = [Array.from({ length: 5 }, () => biz())]
    const u = await createUser({ credits: 20 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 5 }, key())
    expect((job.providerSnapshot as { chain: { key: string }[] }).chain.map((c) => c.key)).not.toContain("mock2")
    expect(await run(job.id)).toMatchObject({ status: "FAILED", fulfilledCount: 0, actualCharged: 0, releasedCredits: 5, errorCode: "PROVIDER_ERROR" })
    expect(behaviors.mock2.calls).toBe(0)
  })

  it("cancels a queued job and releases the full reservation", async () => {
    const u = await createUser({ credits: 20 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 10 }, key())
    const c = await cancelSearchJob(u.id, job.id)
    expect(c).toMatchObject({ status: "CANCELLED", releasedCredits: 10, actualCharged: 0 })
    expect((await wallet(u.id)).availableCredits).toBe(20)
    expect(await raw(job.id)).toEqual({ status: "SKIPPED" })
  })

  it("cancels a running job between batches, charging only delivered records", async () => {
    const u = await createUser({ credits: 50 })
    behaviors.mock.pages = [Array.from({ length: 3 }, () => biz()), Array.from({ length: 30 }, () => biz())]
    let jobId = ""
    behaviors.mock.onCall = async (_i, n) => {
      if (n === 1) await cancelSearchJob(u.id, jobId)
    }
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 20 }, key())
    jobId = job.id
    const done = await run(job.id)
    expect(done).toMatchObject({ status: "CANCELLED", fulfilledCount: 3, actualCharged: 3, releasedCredits: 17 })
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
  })

  it("concurrent workers and settlement replays never double-charge", async () => {
    const u = await createUser({ credits: 50 })
    behaviors.mock.pages = [Array.from({ length: 10 }, () => biz())]
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 10 }, key())
    const results = await Promise.all([raw(job.id), raw(job.id), raw(job.id)])
    expect(results.filter((r) => r.status === "SKIPPED").length).toBe(2)
    await finalizeJob(job.id, "COMPLETED") // replay is a no-op
    expect(await prisma.creditTransaction.count({ where: { referenceId: job.id, type: "CAPTURE" } })).toBe(1)
    expect((await wallet(u.id)).availableCredits).toBe(40)
  })

  it("requeues a crashed worker's job and resumes without duplicate results", async () => {
    const u = await createUser({ credits: 50 })
    behaviors.mock.pages = [Array.from({ length: 8 }, () => biz())]
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 8 }, key())
    await prisma.searchJob.update({ where: { id: job.id }, data: { status: "RUNNING", lockedBy: "dead", lockedUntil: new Date(Date.now() - 1000), attempts: 1 } })
    expect(await reapStaleJobs()).toBe(1)
    expect((await prisma.searchJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("QUEUED")
    expect(await run(job.id)).toMatchObject({ status: "COMPLETED", actualCharged: 8 })
  })

  it("stops at the hard per-job spend ceiling and shows honest partial results", async () => {
    await prisma.sourceProvider.update({ where: { key: "mock" }, data: { maxSpendPerJobEgp: 1.5, maxRecordsPerRequest: 10 } })
    behaviors.mock.pages = Array.from({ length: 5 }, () => Array.from({ length: 2 }, () => biz()))
    const u = await createUser({ credits: 50 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 30 }, key())
    const done = await run(job.id)
    expect(done.errorCode).toBe("BUDGET_EXCEEDED")
    expect(done.status).toBe("PARTIAL")
    const spent = await prisma.providerCostEvent.aggregate({ where: { searchJobId: job.id }, _sum: { costEgp: true } })
    expect(spent._sum.costEgp ?? 0).toBeLessThanOrEqual(1.5)
  })

  it("never delivers suppressed (opted-out) businesses", async () => {
    await addSuppression({ kind: "PHONE", value: "01099999999", source: "ADMIN" })
    behaviors.mock.pages = [[biz({ phones: ["01099999999"] }), biz()]]
    const u = await createUser({ credits: 10 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())
    expect(await run(job.id)).toMatchObject({ fulfilledCount: 1, actualCharged: 1 })
  })

  it("does not charge a user twice for a business they already received", async () => {
    const shared = Array.from({ length: 5 }, () => biz())
    behaviors.mock.pages = [shared]
    const u = await createUser({ credits: 50 })
    const j1 = await createSearchJob(u.id, { ...Q, requestedCount: 5 }, key())
    await run(j1.id)
    behaviors.mock.pages = [[...shared, biz(), biz()]]
    const j2 = await createSearchJob(u.id, { ...Q, requestedCount: 5 }, key())
    expect(await run(j2.id)).toMatchObject({ fulfilledCount: 2, actualCharged: 2 })
  })

  it("kill switch blocks new jobs", async () => {
    await prisma.providerRoutingPolicy.update({ where: { key: "default" }, data: { killSwitch: true } })
    const u = await createUser({ credits: 10 })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())).rejects.toMatchObject({ code: "KILL_SWITCH" })
  })
})

describe("demo mode, trial previews and unlocks", () => {
  it("demo provider jobs are labeled and never consume purchased credits", async () => {
    await usePrimary("demo")
    const u = await createUser({ credits: 10 })
    const job = await createSearchJob(u.id, { ...Q, requestedCount: 5 }, key())
    expect(job).toMatchObject({ isDemo: true, reservedCredits: 0 })
    const done = await run(job.id)
    expect(done).toMatchObject({ actualCharged: 0 })
    expect(done.fulfilledCount).toBeGreaterThan(0)
    const res = await listJobResults(u.id, job.id, {})
    expect(res.items.every((r) => r.isDemo && r.name.startsWith("[تجريبي]"))).toBe(true)
    expect((await wallet(u.id)).availableCredits).toBe(10)
  })

  it("trial previews mask contact fields, are capped, and unlock costs credits exactly once", async () => {
    behaviors.mock.pages = [Array.from({ length: 10 }, () => biz({ website: "https://acme-example.com" }))]
    const u = await createUser({ credits: 3 })
    const job = await createSearchJob(u.id, { ...Q, mode: "PREVIEW", requestedCount: 10 }, key())
    expect(job.reservedCredits).toBe(0)
    await run(job.id)
    const page = await listJobResults(u.id, job.id, {})
    expect(page.items[0].fields.phone).toBe("HIDDEN")
    expect(page.items[0].phones[0]).toContain("•")
    expect(page.items[0].address).toBeNull()
    await expect(createSearchJob(u.id, { ...Q, mode: "PREVIEW", requestedCount: 1 }, key())).rejects.toMatchObject({ code: "TRIAL_EXHAUSTED" })

    const rid = page.items[0].resultId
    await Promise.all([unlockResult(u.id, rid), unlockResult(u.id, rid)])
    expect((await wallet(u.id)).availableCredits).toBe(2)
    const after = await listJobResults(u.id, job.id, {})
    expect(after.items.find((r) => r.resultId === rid)?.fields.phone).toBe("AVAILABLE")
  })
})

describe("ownership + provider switching", () => {
  it("users cannot read each other's jobs or results", async () => {
    behaviors.mock.pages = [[biz()]]
    const a = await createUser({ credits: 5 })
    const b = await createUser({ credits: 5 })
    const job = await createSearchJob(a.id, { ...Q, requestedCount: 1 }, key())
    await run(job.id)
    await expect(getOwnedJob(b.id, job.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(listJobResults(b.id, job.id, {})).rejects.toMatchObject({ code: "NOT_FOUND" })
    const rid = (await listJobResults(a.id, job.id, {})).items[0].resultId
    await expect(unlockResult(b.id, rid)).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("switching the primary engine applies to NEW jobs only and is audited", async () => {
    const admin = await createUser({ role: "ADMIN" })
    const u = await createUser({ credits: 20 })
    const before = await createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())
    await expect(updatePolicy({ id: admin.id, role: "ADMIN" }, { primaryProviderKey: "demo" }, {})).rejects.toMatchObject({ code: "CONFLICT" })
    await updatePolicy({ id: admin.id, role: "ADMIN" }, { primaryProviderKey: "demo" }, { confirm: true, reason: "switch to demo for test" })
    const after = await createSearchJob(u.id, { ...Q, requestedCount: 2 }, key())
    const chain = (j: { providerSnapshot: unknown }) => (j.providerSnapshot as { chain: { key: string }[] }).chain.map((c) => c.key)
    expect(chain(before)).toContain("mock")
    expect(chain(after)).toContain("demo")
    expect(chain(after)).not.toContain("mock")
    expect(await prisma.auditLog.count({ where: { action: "POLICY_UPDATED" } })).toBe(1)
    expect(await prisma.routingPolicyVersion.count()).toBe(1)
  })

  it("an unreviewed or uncapped external provider is never used", async () => {
    await prisma.sourceProvider.update({ where: { key: "mock" }, data: { rightsStatus: "UNREVIEWED" } })
    const u = await createUser({ credits: 10 })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 1 }, key())).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" })
    await prisma.sourceProvider.update({ where: { key: "mock" }, data: { rightsStatus: "APPROVED", dailySpendCapEgp: 0 } })
    await expect(createSearchJob(u.id, { ...Q, requestedCount: 1 }, key())).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" })
  })
})
