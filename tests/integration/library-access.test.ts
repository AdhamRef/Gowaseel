import { randomUUID } from "crypto"
import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { normalizeName } from "@/server/normalize/arabic"
import { createCheckout, getOwnedOrder, submitPaymentProof } from "@/server/payments/orders"
import { approveOrder } from "@/server/payments/review"
import { customerBrowse, getAccess, revokeGrant, takeLeads, upsertGrant } from "@/server/datacenter/service"
import { catalogPackage } from "@/server/payments/plans"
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

describe("library access from plans (Growth = basic, Scale = full)", () => {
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

  it("the basic plan opens no library", async () => {
    const u = await createUser()
    await buy(u.id, "basic")
    expect(await getAccess(u.id)).toBeNull()
  })

  it("Growth: basic access — masked details, advanced filters ignored, takes use the lead balance", async () => {
    await addBiz({ cityKey: "dokki" })
    await addBiz({ phones: [] })
    const u = await createUser()
    await buy(u.id, "growth")
    const balance = catalogPackage("growth")!.credits
    expect(await getAccess(u.id)).toMatchObject({ state: "ACTIVE", source: "PACKAGE", tier: "BASIC", leadBalance: balance })

    const page = await customerBrowse(u.id, { hasPhone: "true" })
    expect(page.total).toBe(2)
    expect(page.items[0]).toMatchObject({ has: null, rating: null, cityKey: null })
    // Never contact values before taking.
    expect(JSON.stringify(page)).not.toContain("+20100")

    const res = await takeLeads(u.id, { count: 2 }, key())
    expect(res.taken).toBe(2)
    expect(await credits(u.id)).toBe(balance - 2)
  })

  it("an empty balance stops takes cleanly", async () => {
    await addBiz()
    const u = await createUser()
    await buy(u.id, "growth")
    await prisma.wallet.update({ where: { userId: u.id }, data: { availableCredits: 0 } })
    await expect(takeLeads(u.id, { count: 1 }, key())).rejects.toMatchObject({ code: "INSUFFICIENT_CREDITS" })
  })

  it("Scale opens full access and upgrades an existing basic grant", async () => {
    await addBiz()
    const u = await createUser()
    await buy(u.id, "growth")
    await buy(u.id, "scale")
    expect(await getAccess(u.id)).toMatchObject({ source: "PACKAGE", tier: "FULL" })
    const page = await customerBrowse(u.id, {})
    expect(page.items[0].has).toEqual({ phone: true, website: true, email: false, social: false })
  })

  it("a purchase never overrides an admin revocation; an active admin allowance stays free", async () => {
    await addBiz()
    const revoked = await createUser()
    const g = await upsertGrant(admin, { userId: revoked.id, leadLimit: 5 })
    await revokeGrant(admin, g.id)
    await buy(revoked.id, "scale")
    expect(await getAccess(revoked.id)).toBeNull()

    const free = await createUser()
    await upsertGrant(admin, { userId: free.id, leadLimit: 5 })
    await buy(free.id, "growth")
    expect(await getAccess(free.id)).toMatchObject({ source: "ADMIN", tier: "FULL", remaining: 5 })
    const before = await credits(free.id)
    await takeLeads(free.id, { count: 1 }, key())
    expect(await credits(free.id)).toBe(before)
  })
})
