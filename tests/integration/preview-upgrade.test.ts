import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { createSearchJob } from "@/server/search/service"
import { processSearchJob } from "@/server/discovery/processJob"
import { planPreviewUpgrade, upgradePreview } from "@/server/search/upgrade"
import { grantCredits, reconcileWallet } from "@/server/credits/wallet"
import { createUser, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

const Q = { intent: "BUSINESS" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
const run = async (jobId: string) => {
  await processSearchJob(jobId, { workerId: "test", sleep: async () => {} })
  return prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
}
const wallet = (userId: string) => prisma.wallet.findUniqueOrThrow({ where: { userId } })
const trial = (userId: string, target?: number) => createSearchJob(userId, { ...Q, mode: "PREVIEW", requestedCount: 10 }, key(), { productMode: "BASIC", targetCount: target ?? null })

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await usePrimary("mock")
})

describe("free preview → full campaign (upgrade)", () => {
  it("unlocks the previewed companies and runs only the rest of the intended size, exactly once", async () => {
    behaviors.mock.pages = [Array.from({ length: 40 }, () => biz())]
    const u = await createUser()
    const preview = await run((await trial(u.id, 25)).id)
    expect(preview).toMatchObject({ mode: "PREVIEW", status: "COMPLETED", fulfilledCount: 10 })

    const plan = await planPreviewUpgrade(preview)
    expect(plan).toMatchObject({ previewCompanies: 10, targetCount: 25, remaining: 15, unlockCredits: 10, runCredits: 15, creditsNeeded: 25 })

    await grantCredits({ userId: u.id, amount: 25, type: "PURCHASE", idempotencyKey: `buy:${u.id}` })
    const up = await upgradePreview(u.id, preview.id, null)
    expect(up.unlocked).toBe(10)
    expect(await prisma.searchResult.count({ where: { searchJobId: preview.id, visibility: "UNLOCKED" } })).toBe(10)
    const next = await prisma.searchJob.findUniqueOrThrow({ where: { id: up.nextJobId! } })
    expect(next).toMatchObject({ mode: "PAID", requestedCount: 15, reservedCredits: 15 })
    expect((await wallet(u.id)).availableCredits).toBe(0)

    // Retry (double click, refresh): nothing charged twice, same paid run.
    const again = await upgradePreview(u.id, preview.id, null)
    expect(again).toMatchObject({ unlocked: 0, nextJobId: up.nextJobId })
    expect((await wallet(u.id)).availableCredits).toBe(0)

    // The paid run delivers NEW companies — the previewed ones are kept, not repeated.
    const done = await run(next.id)
    expect(done).toMatchObject({ status: "COMPLETED", fulfilledCount: 15, actualCharged: 15 })
    const previewBiz = (await prisma.searchResult.findMany({ where: { searchJobId: preview.id }, select: { businessId: true } })).map((r) => r.businessId)
    expect(await prisma.searchResult.count({ where: { searchJobId: next.id, businessId: { in: previewBiz } } })).toBe(0)
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
  })

  it("refuses before changing anything when the balance doesn't cover the whole campaign", async () => {
    behaviors.mock.pages = [Array.from({ length: 20 }, () => biz())]
    const u = await createUser()
    const preview = await run((await trial(u.id, 50)).id)
    await grantCredits({ userId: u.id, amount: 20, type: "PURCHASE", idempotencyKey: `buy:${u.id}` })
    await expect(upgradePreview(u.id, preview.id, null)).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS", details: expect.objectContaining({ creditsNeeded: 50 }) })
    expect(await prisma.searchResult.count({ where: { searchJobId: preview.id, visibility: "PREVIEW" } })).toBe(10)
    expect((await wallet(u.id)).availableCredits).toBe(20)
  })
})

describe("free preview endings and guards", () => {
  it("an empty preview is FAILED in trial wording and returns the free slots", async () => {
    behaviors.mock.pages = [[]]
    const u = await createUser()
    const done = await run((await trial(u.id)).id)
    expect(done.status).toBe("FAILED")
    expect(done.errorMessage).toMatch(/المعاينة المجانية رجعتلك/)
    expect(done.errorMessage).not.toMatch(/كريدت|رصيد/)
    expect((await wallet(u.id)).trialPreviewsUsed).toBe(0)
  })

  it("blocks disposable mailboxes and a second account on the same mailbox", async () => {
    const temp = await createUser({ email: "someone@mailinator.com" })
    await expect(trial(temp.id)).rejects.toMatchObject({ code: "TRIAL_UNAVAILABLE" })

    behaviors.mock.pages = [Array.from({ length: 10 }, () => biz())]
    const first = await createUser({ email: "sara.ahmed@gmail.com" })
    await trial(first.id)
    const alias = await createUser({ email: "SaraAhmed+leads@googlemail.com" })
    await expect(trial(alias.id)).rejects.toMatchObject({ code: "TRIAL_USED" })
  })

  it("caps free previews platform-wide per day", async () => {
    await prisma.adminConfig.upsert({ where: { key: "search" }, create: { key: "search", value: { maxTrialJobsPerDay: 1 } }, update: { value: { maxTrialJobsPerDay: 1 } } })
    await trial((await createUser()).id)
    await expect(trial((await createUser()).id)).rejects.toMatchObject({ code: "TRIAL_BUSY" })
  })
})
