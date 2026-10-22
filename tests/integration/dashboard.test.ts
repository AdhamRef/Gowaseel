import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { createSearchJob } from "@/server/search/service"
import { processSearchJob } from "@/server/discovery/processJob"
import { createCheckout } from "@/server/payments/orders"
import { getDashboardNextSteps } from "@/server/dashboard/summary"
import { createProfile } from "@/server/profiles/service"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { createUser, enableVodafoneCash, key, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

/**
 * Phase 5: the home dashboard's single next step and repeat suggestions,
 * computed from real records (mock provider; no paid calls).
 */
const Q = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }

async function finishedCampaign(userId: string, items = [biz(), biz(), biz({ phones: [] })], extra: object = {}) {
  behaviors.mock.pages = [items]
  const job = await createSearchJob(userId, { ...Q, requestedCount: items.length, ...extra }, key())
  await processSearchJob(job.id, { workerId: "t", sleep: async () => {} })
  return prisma.searchJob.findUniqueOrThrow({ where: { id: job.id } })
}

beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await usePrimary("mock")
})

describe("dashboard next step from real data", () => {
  it("new account → newUser; after a campaign → completed with real stats and repeat ideas", async () => {
    const u = await createUser({ credits: 3 })
    expect((await getDashboardNextSteps(u.id)).state).toMatchObject({ kind: "creditsReady", companies: 3 })

    const fresh = await createUser()
    expect((await getDashboardNextSteps(fresh.id)).state).toMatchObject({ kind: "newUser" })
    expect((await getDashboardNextSteps(fresh.id)).repeat).toEqual([])

    const job = await finishedCampaign(u.id)
    expect(job.fulfilledCount).toBeGreaterThan(0)
    await prisma.searchResult.updateMany({ where: { searchJobId: job.id }, data: { prospectStatus: "SAVED" } })
    const { state, repeat } = await getDashboardNextSteps(u.id)
    expect(state).toMatchObject({ kind: "completed", campaign: { id: job.id, label: "مطاعم في القاهرة" } })
    if (state.kind !== "completed") throw new Error("state")
    const withPhone = await prisma.searchResult.count({ where: { searchJobId: job.id, business: { is: { phones: { isEmpty: false } } } } })
    expect(state.stats).toEqual({ delivered: job.fulfilledCount, withPhone, saved: job.fulfilledCount, aiReady: 0 })

    // Repeat: same target in a nearby governorate — built from this campaign only.
    expect(repeat[0]).toMatchObject({ kind: "newArea", targetLabel: "مطاعم", fromAreaLabel: "القاهرة", areaLabel: "الجيزة" })
    expect(parseCampaignPrefill(Object.fromEntries(new URL(repeat[0].href, "http://x").searchParams))).toMatchObject({ categoryKey: "restaurants", governorateKey: "giza", count: 3 })
  })

  it("profile target types become «same area, new target» suggestions", async () => {
    const u = await createUser({ credits: 10 })
    const profile = await createProfile(u.id, { businessName: "بوست", mainOffer: "إدارة صفحات", services: [], targetCategories: ["restaurants", "cafes"], targetGovernorates: ["cairo"], targetCities: [] })
    const job = await finishedCampaign(u.id)
    await prisma.searchJob.update({ where: { id: job.id }, data: { businessProfileId: profile.id, productMode: "AI_PROSPECTING" } })
    const { repeat } = await getDashboardNextSteps(u.id)
    const target = repeat.find((r) => r.kind === "newTarget")
    expect(target).toMatchObject({ targetLabel: "كافيهات", areaLabel: "القاهرة" })
    const p = parseCampaignPrefill(Object.fromEntries(new URL(target!.href, "http://x").searchParams))
    expect(p).toMatchObject({ categoryKey: "cafes", governorateKey: "cairo", profileId: profile.id, offer: "إدارة صفحات", mode: "AI_PROSPECTING" })
  })

  it("insufficient balance names the exact need and a covering package; an open order takes over", async () => {
    const admin = await createUser({ role: "ADMIN" })
    await enableVodafoneCash(admin.id)
    const u = await createUser({ credits: 3 })
    const job = await finishedCampaign(u.id)
    await prisma.searchJob.update({ where: { id: job.id }, data: { finishedAt: new Date(Date.now() - 30 * 86400_000), requestedCount: 40 } })
    await prisma.wallet.update({ where: { userId: u.id }, data: { trialPreviewsUsed: 100 } })
    const { state } = await getDashboardNextSteps(u.id)
    const available = (await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })).availableCredits
    expect(state).toMatchObject({ kind: "insufficient", need: { leads: 40, ai: 0 }, gap: { leads: 40 - available }, recommended: { key: "starter" } })

    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "starter" }, key())
    expect((await getDashboardNextSteps(u.id)).state).toMatchObject({ kind: "pendingPayment", order: { id: order.id, status: "AWAITING_TRANSFER" } })
  })
})
