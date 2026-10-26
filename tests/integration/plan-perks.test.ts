import { randomUUID } from "crypto"
import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { normalizeName } from "@/server/normalize/arabic"
import { createCheckout, getOwnedOrder, submitPaymentProof } from "@/server/payments/orders"
import { approveOrder } from "@/server/payments/review"
import { customerBrowse, getAccess, revokeGrant, takeLeads, upsertGrant } from "@/server/datacenter/service"
import { createUser, enableVodafoneCash, key, makePng, resetDb, seed } from "./helpers"

const CHECK = { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true }
const credits = async (userId: string) => (await prisma.wallet.findUnique({ where: { userId } }))?.availableCredits ?? 0

async function addBiz(over: Record<string, unknown> = {}) {
  const name = `شركة ${randomUUID().slice(0, 6)}`
  return prisma.business.create({
    data: {
      uid: randomUUID(), displayName: name, normalizedName: normalizeName(name), categoryKey: "restaurants", rawCategories: [],
      governorateKey: "giza", cityKey: null, phones: ["+201000000000"], emails: [], socialLinks: [], website: "https://example.com",
      primarySource: "outscraper", reuseAllowed: true, exportAllowed: false, sourceRating: 4.5, sourceReviewCount: 120,
      ...over,
    },
  })
}

describe("plan perks (Oct 2026 pricing)", () => {
  let admin: { id: string; role: string }

  beforeEach(async () => {
    await resetDb()
    await seed()
    const a = await createUser({ role: "ADMIN" })
    admin = { id: a.id, role: "ADMIN" }
    await enableVodafoneCash(admin.id)
  })

  async function buy(userId: string, packageKey: string) {
    const order = await createCheckout(userId, { kind: "CREDITS", packageKey }, key())
    await submitPaymentProof(userId, order.id, makePng(64, 64, Math.floor(Math.random() * 1000)), {})
    const pending = await getOwnedOrder(userId, order.id)
    return approveOrder(admin, pending.id, { verifiedAmountMinor: pending.amountMinor, checklist: CHECK })
  }

  it("seeds the three plans with their perks", async () => {
    const plans = await prisma.creditPackage.findMany({ where: { key: { in: ["basic-500", "growth-1000", "scale-2000"] } }, orderBy: { sortOrder: "asc" } })
    expect(plans.map((p) => [p.priceMinor, p.credits, p.libraryAccess, p.replacementGuarantee, p.prioritySupport])).toEqual([
      [39900, 500, "NONE", false, false],
      [79900, 1000, "BASIC", true, false],
      [149900, 2000, "FULL", true, true],
    ])
  })

  it("the basic plan opens no library; the order snapshot records the perks", async () => {
    const u = await createUser()
    const order = await buy(u.id, "basic-500")
    expect(order.itemSnapshot).toMatchObject({ packageKey: "basic-500", libraryAccess: "NONE", replacementGuarantee: false, prioritySupport: false })
    expect(await getAccess(u.id)).toBeNull()
    expect(await credits(u.id)).toBe(500)
  })

  it("growth opens BASIC library access: masked details, advanced filters ignored, takes use the lead balance", async () => {
    await addBiz({ cityKey: "dokki" })
    await addBiz({ phones: [] })
    const u = await createUser()
    await buy(u.id, "growth-1000")

    const access = await getAccess(u.id)
    expect(access).toMatchObject({ state: "ACTIVE", source: "PACKAGE", tier: "BASIC", leadBalance: 1000 })

    const page = await customerBrowse(u.id, { hasPhone: "true" })
    // hasPhone is a FULL-tier filter: dropped, so both companies show.
    expect(page.total).toBe(2)
    expect(page.tier).toBe("BASIC")
    expect(page.items[0]).toMatchObject({ has: null, rating: null, cityKey: null })

    const res = await takeLeads(u.id, { count: 2 }, key())
    expect(res.taken).toBe(2)
    expect(await credits(u.id)).toBe(998)
    const job = await prisma.searchJob.findUniqueOrThrow({ where: { id: res.jobId } })
    expect(job.actualCharged).toBe(2)
    const tx = await prisma.creditTransaction.findMany({ where: { userId: u.id, type: "UNLOCK" } })
    expect(tx.map((t) => t.amount)).toEqual([-2])
  })

  it("a plan take fails cleanly when the lead balance is empty", async () => {
    await addBiz()
    const u = await createUser()
    await buy(u.id, "growth-1000")
    await prisma.wallet.update({ where: { userId: u.id }, data: { availableCredits: 0 } })
    await expect(takeLeads(u.id, { count: 1 }, key())).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS" })
    expect(await prisma.searchJob.count({ where: { userId: u.id } })).toBe(0)
  })

  it("scale opens FULL access and upgrades an existing BASIC plan grant", async () => {
    await addBiz()
    const u = await createUser()
    await buy(u.id, "growth-1000")
    await buy(u.id, "scale-2000")
    const access = await getAccess(u.id)
    expect(access).toMatchObject({ source: "PACKAGE", tier: "FULL", leadBalance: 3000 })
    const page = await customerBrowse(u.id, {})
    expect(page.items[0].has).toEqual({ phone: true, website: true, email: false, social: false })
    expect(page.items[0].rating).toBe(4.5)
  })

  it("a purchase never overrides an admin revocation, and an active admin allowance stays free", async () => {
    await addBiz()
    const revoked = await createUser()
    const g = await upsertGrant(admin, { userId: revoked.id, leadLimit: 5 })
    await revokeGrant(admin, g.id)
    await buy(revoked.id, "scale-2000")
    expect(await getAccess(revoked.id)).toBeNull()

    const free = await createUser()
    await upsertGrant(admin, { userId: free.id, leadLimit: 5 })
    await buy(free.id, "growth-1000")
    expect(await getAccess(free.id)).toMatchObject({ source: "ADMIN", tier: "FULL", remaining: 5 })
    await takeLeads(free.id, { count: 1 }, key())
    // Admin allowance: no lead credits charged.
    expect(await credits(free.id)).toBe(1000)
  })
})
