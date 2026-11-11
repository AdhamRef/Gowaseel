import { beforeEach, describe, expect, it } from "vitest"
import { catalogPackage } from "@/server/payments/plans"
import { prisma } from "@/server/db"
import { createCheckout, getOwnedOrder, presentOrderForUser, submitPaymentProof } from "@/server/payments/orders"
import { approveOrder } from "@/server/payments/review"
import { getPaymentNextSteps } from "@/server/payments/next-step"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { resumeUrl, type ReturnTo } from "@/server/campaigns/resume"
import { createProfile } from "@/server/profiles/service"
import { createUser, enableVodafoneCash, key, makePng, resetDb, seed } from "./helpers"

/**
 * Phase 4: insufficient balance → checkout remembers the campaign → proof →
 * admin approval → notification/dashboard link back to the filled builder.
 * Payment state machine and fulfillment are the existing ones (unchanged).
 */
const CHECK = { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true }

const campaign = (profileId: string): ReturnTo => ({
  label: "مطاعم في الجيزة",
  path: resumeUrl({
    intent: "BUSINESS", mode: "AI_PROSPECTING", profileId, offer: "إدارة صفحات السوشيال ميديا", categoryKey: "restaurants", keywords: null,
    governorateKey: "giza", cityKey: null, districtKey: null, count: 150, requirePhone: true, requireWebsite: false, research: 10, campaignName: "مطاعم الجيزة — أكتوبر",
  }),
})

let admin: { id: string; role: string }
beforeEach(async () => {
  await resetDb()
  await seed()
  const a = await createUser({ role: "ADMIN" })
  admin = { id: a.id, role: "ADMIN" }
  await enableVodafoneCash(admin.id)
})

describe("checkout remembers the campaign (returnTo in itemSnapshot)", () => {
  it("stores a sanitized builder target, drops anything else, and re-points a reused open order", async () => {
    const u = await createUser()
    const target = campaign("a".repeat(24))
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "growth", returnTo: target }, key())
    expect((order.itemSnapshot as unknown as { returnTo: ReturnTo }).returnTo).toEqual(target)
    // Price and quantities still come from the catalog only.
    const growth = catalogPackage("growth")!
    expect(order).toMatchObject({ amountMinor: 79900, creditsQuantity: growth.credits, aiInsightsQuantity: growth.aiInsights, deepResearchQuantity: growth.deepResearch, status: "AWAITING_TRANSFER" })

    // Same package again from another campaign → same open order, new target.
    const other = { label: "عيادات في القاهرة", path: "/dashboard/campaigns/new?category=clinics&gov=cairo&step=review&from=order" }
    const again = await createCheckout(u.id, { kind: "CREDITS", packageKey: "growth", returnTo: other }, key())
    expect(again.id).toBe(order.id)
    expect((again.itemSnapshot as unknown as { returnTo: ReturnTo }).returnTo).toEqual(other)

    // External / non-builder targets are never stored.
    for (const bad of [
      { label: "x y", path: "https://evil.example/dashboard/campaigns/new" },
      { label: "x y", path: "//evil.example" },
      { label: "x y", path: "/dashboard/credits" },
      { label: "x y", path: "javascript:alert(1)" },
    ]) {
      const v = await createUser()
      const o = await createCheckout(v.id, { kind: "CREDITS", packageKey: "basic", returnTo: bad }, key())
      expect((o.itemSnapshot as unknown as { returnTo?: unknown }).returnTo).toBeUndefined()
    }
    // The customer view exposes it for the order page.
    expect((await presentOrderForUser(await getOwnedOrder(u.id, order.id))).item).toMatchObject({ returnTo: other })
  })
})

describe("approval brings the customer back to the campaign", () => {
  it("proof is not confirmation; approval notifies with a link to the filled builder; the prompt clears after a paid campaign", async () => {
    const u = await createUser()
    const profile = await createProfile(u.id, { businessName: "بوست", mainOffer: "إدارة صفحات السوشيال ميديا", services: [], targetCategories: ["restaurants"], targetGovernorates: ["giza"], targetCities: [] })
    const target = campaign(profile.id)
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "growth", returnTo: target }, key())

    let next = await getPaymentNextSteps(u.id)
    expect(next.openOrder).toMatchObject({ id: order.id, status: "AWAITING_TRANSFER" })
    expect(next.resume).toBeNull()

    await submitPaymentProof(u.id, order.id, makePng(64, 64, 7), {})
    next = await getPaymentNextSteps(u.id)
    expect(next.openOrder).toMatchObject({ id: order.id, status: "PENDING_REVIEW" })
    expect(next.resume).toBeNull()
    expect(await prisma.notification.count({ where: { userId: u.id, type: "PAYMENT_APPROVED" } })).toBe(0)
    expect((await prisma.wallet.findUnique({ where: { userId: u.id } }))?.availableCredits ?? 0).toBe(0)

    await approveOrder(admin, order.id, { verifiedAmountMinor: 79900, checklist: CHECK })
    const n = await prisma.notification.findFirstOrThrow({ where: { userId: u.id, type: "PAYMENT_APPROVED" } })
    expect(n.title).toBe("باقتك اتفعلت — كمّل حملة مطاعم في الجيزة")
    expect(n.link).toBe(target.path)
    expect(n.body).toContain(`${catalogPackage("growth")!.credits} كريدت`)
    expect(n.body).not.toMatch(/ساعة|دقيقة|يوم/)

    // One click from the notification: the builder reopens at review with every answer.
    const prefill = parseCampaignPrefill(Object.fromEntries(new URL(n.link!, "http://x").searchParams))
    expect(prefill).toMatchObject({
      intent: "BUSINESS", mode: "AI_PROSPECTING", profileId: profile.id, offer: "إدارة صفحات السوشيال ميديا", categoryKey: "restaurants", governorateKey: "giza",
      count: 150, requirePhone: true, research: 10, campaignName: "مطاعم الجيزة — أكتوبر", fromOrder: true, startStep: 4,
    })

    next = await getPaymentNextSteps(u.id)
    expect(next.openOrder).toBeNull()
    expect(next.resume).toMatchObject({ orderId: order.id, label: "مطاعم في الجيزة", path: target.path })

    // A free preview doesn't count; a paid campaign after approval does.
    const job = { userId: u.id, intent: "BUSINESS" as const, filters: {}, queryHash: "h", requestedCount: 10, estimatedCost: 10, providerSnapshot: {} }
    await prisma.searchJob.create({ data: { ...job, mode: "PREVIEW", idempotencyKey: key() } })
    expect((await getPaymentNextSteps(u.id)).resume).not.toBeNull()
    await prisma.searchJob.create({ data: { ...job, mode: "PAID", idempotencyKey: key() } })
    expect((await getPaymentNextSteps(u.id)).resume).toBeNull()
  })

  it("orders bought without a campaign link to the order page", async () => {
    const u = await createUser()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, key())
    await submitPaymentProof(u.id, order.id, makePng(64, 64, 9), {})
    await approveOrder(admin, order.id, { verifiedAmountMinor: 39900, checklist: CHECK })
    const n = await prisma.notification.findFirstOrThrow({ where: { userId: u.id, type: "PAYMENT_APPROVED" } })
    expect(n).toMatchObject({ title: "الباقة الأساسية اتفعلت", link: `/dashboard/billing/${order.id}` })
    expect((await getPaymentNextSteps(u.id)).resume).toBeNull()
  })
})
