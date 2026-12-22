import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { createCheckout, getOwnedOrder, submitPaymentProof } from "@/server/payments/orders"
import { approveOrder } from "@/server/payments/review"
import { processSearchJob } from "@/server/discovery/processJob"
import { createPlan, generatePlan, updatePlanInputs, type PlanViewer } from "@/server/plans/service"
import { launchPaidPlan, relaunchPlan } from "@/server/plans/launch"
import { catalogPackage } from "@/server/payments/plans"
import { createSearchJob } from "@/server/search/service"
import { setConfig } from "@/server/config/adminConfig"
import { DEFAULT_AI_CONFIG } from "@/server/config/defaults"
import { createUser, enableVodafoneCash, key, makePng, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

const CHECK = { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true }
const answers = { industry: "وكالة تسويق", offer: "إدارة سوشيال ميديا للمطاعم", categoryKeys: ["restaurants"], governorateKey: "cairo", objective: "best_fit" }

describe("paid plan launch", () => {
  let admin: { id: string; role: string }
  let user: { id: string }
  let viewer: PlanViewer

  beforeEach(async () => {
    await resetDb()
    await seed()
    const a = await createUser({ role: "ADMIN" })
    admin = { id: a.id, role: "ADMIN" }
    await enableVodafoneCash(admin.id)
    await installMockProvider("mock")
    await usePrimary("mock")
    user = await createUser()
    viewer = { userId: user.id, anonHash: null, ip: null }
  })

  async function readyPlan() {
    const p = await createPlan(viewer, answers)
    return generatePlan(viewer, p.id)
  }

  async function buy(planId: string, packageKey: "basic" | "growth" | "scale" = "basic") {
    const order = await createCheckout(user.id, { kind: "CREDITS", packageKey, audiencePlanId: planId }, key())
    await submitPaymentProof(user.id, order.id, makePng(64, 64, Math.floor(Math.random() * 1000)), {})
    return getOwnedOrder(user.id, order.id)
  }

  it("never launches before the payment is confirmed; approval launches exactly one campaign", async () => {
    const plan = await readyPlan()
    const order = await buy(plan.id)
    expect(order.itemSnapshot).toMatchObject({ audiencePlanId: plan.id })
    expect((await prisma.audiencePlan.findUniqueOrThrow({ where: { id: plan.id } })).status).toBe("PAYMENT_PENDING")

    expect(await launchPaidPlan(order.id)).toEqual({ status: "SKIPPED", reason: "NOT_PAID" })
    await expect(relaunchPlan(user.id, plan.id)).resolves.toMatchObject({ status: "SKIPPED" })
    expect(await prisma.searchJob.count({ where: { audiencePlanId: plan.id } })).toBe(0)

    await approveOrder(admin, order.id, { verifiedAmountMinor: order.amountMinor, checklist: CHECK })
    const after = await prisma.audiencePlan.findUniqueOrThrow({ where: { id: plan.id } })
    expect(after.status).toBe("GENERATING")
    const jobs = await prisma.searchJob.findMany({ where: { audiencePlanId: plan.id } })
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ userId: user.id, mode: "PAID", status: "QUEUED", requestedCount: catalogPackage("basic")!.credits })
    expect(after.searchJobId).toBe(jobs[0].id)

    // Webhook retry, double click, page refresh: same job.
    await expect(launchPaidPlan(order.id)).resolves.toEqual({ status: "LAUNCHED", jobId: jobs[0].id })
    await expect(relaunchPlan(user.id, plan.id)).resolves.toEqual({ status: "LAUNCHED", jobId: jobs[0].id })
    await Promise.all([launchPaidPlan(order.id), launchPaidPlan(order.id)])
    expect(await prisma.searchJob.count({ where: { audiencePlanId: plan.id } })).toBe(1)
  })

  it.each(["growth", "scale"] as const)("the %s package starts by itself for its full quantity, above the self-serve search limit", async (packageKey) => {
    const plan = await readyPlan()
    const order = await buy(plan.id, packageKey)
    await approveOrder(admin, order.id, { verifiedAmountMinor: order.amountMinor, checklist: CHECK })
    const after = await prisma.audiencePlan.findUniqueOrThrow({ where: { id: plan.id } })
    expect(after.launchError).toBeNull()
    expect(after.status).toBe("GENERATING")
    const pack = catalogPackage(packageKey)!
    const job = await prisma.searchJob.findFirstOrThrow({ where: { audiencePlanId: plan.id } })
    expect(job).toMatchObject({ requestedCount: pack.credits, reservedCredits: pack.credits })
    // The limit still protects searches typed in by hand.
    await expect(createSearchJob(user.id, { ...(job.filters as object), mode: "PAID", requestedCount: pack.credits }, key())).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
  })

  it("with AI on, a large package also reserves its messages and its website reading", async () => {
    const before = process.env.OPENAI_API_KEY
    process.env.OPENAI_API_KEY = "test-key"
    try {
      await setConfig("ai", { ...DEFAULT_AI_CONFIG, enabled: true }, admin)
      const plan = await readyPlan()
      const order = await buy(plan.id, "scale")
      await approveOrder(admin, order.id, { verifiedAmountMinor: order.amountMinor, checklist: CHECK })
      const job = await prisma.searchJob.findFirstOrThrow({ where: { audiencePlanId: plan.id } })
      const pack = catalogPackage("scale")!
      expect(job).toMatchObject({ productMode: "AI_PROSPECTING", aiReserved: pack.aiInsights, researchReserved: pack.deepResearch })
    } finally {
      if (before === undefined) delete process.env.OPENAI_API_KEY
      else process.env.OPENAI_API_KEY = before
    }
  })

  it("a short campaign ends honestly: delivered ones are charged, the rest returns, the plan completes", async () => {
    const plan = await readyPlan()
    const order = await buy(plan.id)
    await approveOrder(admin, order.id, { verifiedAmountMinor: order.amountMinor, checklist: CHECK })
    const job = await prisma.searchJob.findFirstOrThrow({ where: { audiencePlanId: plan.id } })
    behaviors.mock.pages = [[biz(), biz(), biz()]]
    await processSearchJob(job.id, { workerId: "t", sleep: async () => {} })
    const done = await prisma.searchJob.findUniqueOrThrow({ where: { id: job.id } })
    expect(done.fulfilledCount).toBe(3)
    expect(done.status).toBe("PARTIAL")
    // The plan's criteria were not relaxed to fill the quantity.
    expect((done.filters as { requirePhone?: boolean }).requirePhone).toBe(true)
    const wallet = await prisma.wallet.findUniqueOrThrow({ where: { userId: user.id } })
    expect(wallet.availableCredits).toBe(catalogPackage("basic")!.credits - 3)
    expect((await prisma.audiencePlan.findUniqueOrThrow({ where: { id: plan.id } })).status).toBe("COMPLETED")
  })

  it("someone else's plan can't be bought, and a purchased plan can't be edited", async () => {
    const plan = await readyPlan()
    const other = await createUser()
    await expect(createCheckout(other.id, { kind: "CREDITS", packageKey: "basic", audiencePlanId: plan.id }, key())).rejects.toMatchObject({ code: "NOT_FOUND" })
    await buy(plan.id)
    await expect(updatePlanInputs(viewer, plan.id, { ...answers, offer: "حاجة تانية خالص" })).rejects.toMatchObject({ code: "CONFLICT" })
    // A new draft never touches the purchased plan.
    const fresh = await createPlan(viewer, { ...answers, offer: "تصميم مواقع للمطاعم" })
    expect(fresh.id).not.toBe(plan.id)
    expect((await prisma.audiencePlan.findUniqueOrThrow({ where: { id: plan.id } })).status).toBe("PAYMENT_PENDING")
  })

  it("a failed automatic start keeps the plan paid and the credits, and can be started again once", async () => {
    const plan = await readyPlan()
    const order = await buy(plan.id)
    // The data source is switched off at approval time → start fails, approval still succeeds.
    await prisma.sourceProvider.update({ where: { key: "mock" }, data: { enabled: false } })
    await approveOrder(admin, order.id, { verifiedAmountMinor: order.amountMinor, checklist: CHECK })
    const stuck = await prisma.audiencePlan.findUniqueOrThrow({ where: { id: plan.id } })
    expect(stuck.status).toBe("PAID")
    expect(stuck.launchError).toBeTruthy()
    expect((await prisma.wallet.findUniqueOrThrow({ where: { userId: user.id } })).availableCredits).toBe(catalogPackage("basic")!.credits)

    await prisma.sourceProvider.update({ where: { key: "mock" }, data: { enabled: true } })
    const r = await relaunchPlan(user.id, plan.id)
    expect(r.status).toBe("LAUNCHED")
    expect(await prisma.searchJob.count({ where: { audiencePlanId: plan.id } })).toBe(1)
  })
})
