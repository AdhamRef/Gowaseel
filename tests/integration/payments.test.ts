import { beforeEach, describe, expect, it } from "vitest"
import { catalogPackage } from "@/server/payments/plans"
import { prisma } from "@/server/db"
import { setConfig } from "@/server/config/adminConfig"
import { DEFAULT_VODAFONE_CASH_CONFIG } from "@/server/config/defaults"
import { createCheckout, expireStaleOrders, getOwnedOrder, submitPaymentProof } from "@/server/payments/orders"
import { approveOrder, rejectOrder, requestMoreInfo } from "@/server/payments/review"
import { DEFAULT_COURSE_SLUG } from "@/server/course/service"
import { getObject } from "@/server/storage"
import { reconcileWallet, unitWhere } from "@/server/credits/wallet"
import { createUser, enableVodafoneCash, key, makePng, resetDb, seed } from "./helpers"

// The basic plan as checkout prices it today (quantities change when the launch offer ends).
const BASIC = catalogPackage("basic")!
const CHECK = { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true }
const credits = async (userId: string) => (await prisma.wallet.findUnique({ where: { userId } }))?.availableCredits ?? 0

let admin: { id: string; role: string }
beforeEach(async () => {
  await resetDb()
  await seed()
  const a = await createUser({ role: "ADMIN" })
  admin = { id: a.id, role: "ADMIN" }
})

async function pendingOrder(userId: string, item: object = { kind: "CREDITS", packageKey: "basic" }, png = makePng(64, 64, Math.floor(Math.random() * 1000)), ref?: string) {
  const order = await createCheckout(userId, item, key())
  await submitPaymentProof(userId, order.id, png, { customerReference: ref })
  return getOwnedOrder(userId, order.id)
}

describe("Vodafone Cash checkout", () => {
  it("is disabled until an admin configures a destination wallet", async () => {
    const u = await createUser()
    await expect(createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, key())).rejects.toMatchObject({ code: "CHECKOUT_DISABLED" })
  })

  it("derives price server-side and snapshots settings so later edits don't mutate the order", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic", amountMinor: 1, credits: 99999 }, key())
    expect(order).toMatchObject({ amountMinor: 39900, creditsQuantity: BASIC.credits, aiInsightsQuantity: BASIC.aiInsights, deepResearchQuantity: BASIC.deepResearch, destinationNumberSnapshot: "01000000000", status: "AWAITING_TRANSFER" })
    await setConfig("payments.vodafoneCash", { ...DEFAULT_VODAFONE_CASH_CONFIG, enabled: true, destinationNumber: "01111111111", recipientName: "Other" }, admin, "rotate wallet")
    expect((await getOwnedOrder(u.id, order.id)).destinationNumberSnapshot).toBe("01000000000")
  })

  it("screenshot submission alone grants nothing and is stored privately", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await pendingOrder(u.id)
    expect(order.status).toBe("PENDING_REVIEW")
    expect(await credits(u.id)).toBe(0)
    const sub = await prisma.manualPaymentSubmission.findFirstOrThrow({ where: { orderId: order.id } })
    expect(sub.screenshotStorageKey).toMatch(/^payment-proofs\/\d{4}\/\d{2}\/[a-f0-9]{32}\.png$/)
    expect((await getObject(sub.screenshotStorageKey)).length).toBe(sub.screenshotBytes)
  })

  it("rejects non-image uploads regardless of claimed type", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, key())
    await expect(submitPaymentProof(u.id, order.id, Buffer.from("<html><script>x</script>"), {})).rejects.toMatchObject({ code: "INVALID_FILE" })
    expect((await getOwnedOrder(u.id, order.id)).status).toBe("AWAITING_TRANSFER")
  })
})

describe("admin approval — exactly once", () => {
  it("requires ADMIN role and the full verification checklist", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await pendingOrder(u.id)
    await expect(approveOrder({ id: u.id, role: "OPERATOR" }, order.id, { verifiedAmountMinor: 39900, checklist: CHECK })).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(approveOrder(admin, order.id, { verifiedAmountMinor: 39900, checklist: { ...CHECK, checkedWalletHistory: false } })).rejects.toBeTruthy()
    expect(await credits(u.id)).toBe(0)
  })

  it("blocks approval of a partial / mismatched transfer", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await pendingOrder(u.id)
    await expect(approveOrder(admin, order.id, { verifiedAmountMinor: 10000, checklist: CHECK })).rejects.toMatchObject({ code: "AMOUNT_MISMATCH" })
    expect((await getOwnedOrder(u.id, order.id)).status).toBe("PENDING_REVIEW")
  })

  it("credits a package once; double clicks and concurrent admins can't double-credit", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await pendingOrder(u.id)
    const admin2 = await createUser({ role: "ADMIN" })
    const results = await Promise.allSettled([
      approveOrder(admin, order.id, { verifiedAmountMinor: 39900, checklist: CHECK }),
      approveOrder(admin, order.id, { verifiedAmountMinor: 39900, checklist: CHECK }),
      approveOrder({ id: admin2.id, role: "ADMIN" }, order.id, { verifiedAmountMinor: 39900, checklist: CHECK }),
    ])
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(1)
    expect(await credits(u.id)).toBe(BASIC.credits)
    await expect(approveOrder(admin, order.id, { verifiedAmountMinor: 39900, checklist: CHECK })).rejects.toMatchObject({ code: "ALREADY_PROCESSED" })
    expect(await prisma.creditTransaction.count({ where: { userId: u.id, type: "PURCHASE", ...unitWhere("LEAD") } })).toBe(1)
    // Package allowances are granted exactly once too (Scenario G).
    expect(await prisma.creditTransaction.count({ where: { userId: u.id, type: "PURCHASE", unit: "AI_INSIGHT" } })).toBe(1)
    expect((await prisma.wallet.findUniqueOrThrow({ where: { userId: u.id } })).aiAvailable).toBe(BASIC.credits)
    expect((await reconcileWallet(u.id)).consistent).toBe(true)
    expect(await prisma.auditLog.count({ where: { action: "PAYMENT_APPROVED", entityId: order.id } })).toBe(1)
  })

  it("course approval enrolls and grants the included 50 credits exactly once", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await pendingOrder(u.id, { kind: "COURSE", courseSlug: DEFAULT_COURSE_SLUG })
    expect(order.amountMinor).toBe(19900)
    await Promise.allSettled([1, 2].map(() => approveOrder(admin, order.id, { verifiedAmountMinor: 19900, checklist: CHECK })))
    expect(await credits(u.id)).toBe(50)
    expect(await prisma.courseEnrollment.count({ where: { userId: u.id } })).toBe(1)
    expect(await prisma.entitlementGrant.count({ where: { orderId: order.id } })).toBe(2)
    await expect(createCheckout(u.id, { kind: "COURSE", courseSlug: DEFAULT_COURSE_SLUG }, key())).rejects.toMatchObject({ code: "CONFLICT" })
  })

  it("rejected / needs-info orders grant nothing and allow versioned resubmission", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await pendingOrder(u.id)
    await requestMoreInfo(admin, order.id, { message: "ابعت رقم العملية" })
    expect((await getOwnedOrder(u.id, order.id)).status).toBe("NEEDS_INFO")
    await submitPaymentProof(u.id, order.id, makePng(70, 70, 7), { customerReference: "TX123" })
    await rejectOrder(admin, order.id, { reason: "التحويل مش ظاهر في السجل" })
    expect(await credits(u.id)).toBe(0)
    await submitPaymentProof(u.id, order.id, makePng(71, 71, 8), {})
    const subs = await prisma.manualPaymentSubmission.findMany({ where: { orderId: order.id }, orderBy: { version: "asc" } })
    expect(subs.map((s) => s.version)).toEqual([1, 2, 3])
    // v1 is superseded by the resubmission that answered the info request.
    expect(subs.map((s) => s.status)).toEqual(["SUPERSEDED", "REJECTED", "PENDING_REVIEW"])
    await approveOrder(admin, order.id, { verifiedAmountMinor: 39900, checklist: CHECK })
    expect(await credits(u.id)).toBe(BASIC.credits)
  })

  it("flags reused screenshots and blocks reuse of a verified wallet reference", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const png = makePng(80, 80, 3)
    const o1 = await pendingOrder(u.id, undefined, png, "REF-1")
    const o2 = await pendingOrder(u.id, { kind: "CREDITS", packageKey: "growth" }, png, "REF-1")
    expect(o2.flags).toEqual(expect.arrayContaining(["DUPLICATE_SCREENSHOT", "DUPLICATE_CUSTOMER_REFERENCE"]))
    expect(o2.status).toBe("PENDING_REVIEW") // flagged, not auto-rejected
    await approveOrder(admin, o1.id, { verifiedAmountMinor: 39900, verifiedExternalReference: "WALLET-777", checklist: CHECK })
    await expect(approveOrder(admin, o2.id, { verifiedAmountMinor: 79900, verifiedExternalReference: "WALLET-777", checklist: CHECK })).rejects.toMatchObject({ code: "DUPLICATE_REFERENCE" })
    expect(await credits(u.id)).toBe(BASIC.credits)
    expect((await getOwnedOrder(u.id, o2.id)).status).toBe("PENDING_REVIEW")
  })

  it("expired orders cannot receive proof; other users cannot see orders", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const other = await createUser()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, key())
    await expect(getOwnedOrder(other.id, order.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(submitPaymentProof(other.id, order.id, makePng(), {})).rejects.toMatchObject({ code: "NOT_FOUND" })
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    await expect(submitPaymentProof(u.id, order.id, makePng(), {})).rejects.toMatchObject({ code: "ORDER_EXPIRED" })
    expect(await expireStaleOrders()).toBe(1)
    expect((await getOwnedOrder(u.id, order.id)).status).toBe("EXPIRED")
  })
})
