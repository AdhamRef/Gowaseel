import { randomUUID } from "crypto"
import { beforeEach, describe, expect, it } from "vitest"
import { prisma } from "@/server/db"
import { normalizeName } from "@/server/normalize/arabic"
import { listJobResults } from "@/server/search/results"
import { adminBrowse, customerBrowse, dataCenterStats, getAccess, previewScope, revokeGrant, takeLeads, upsertGrant } from "@/server/datacenter/service"
import { createUser, key, resetDb, seed } from "./helpers"

async function addBiz(over: Record<string, unknown> = {}) {
  const name = (over.displayName as string) ?? `شركة ${randomUUID().slice(0, 6)}`
  return prisma.business.create({
    data: {
      uid: randomUUID(), displayName: name, normalizedName: normalizeName(name), categoryKey: "restaurants", rawCategories: [],
      governorateKey: "giza", cityKey: null, phones: ["+201000000000"], emails: [], socialLinks: [], website: "https://example.com",
      primarySource: "outscraper", reuseAllowed: false, exportAllowed: false, sourceRating: 4.5, sourceReviewCount: 120,
      ...over,
    },
  })
}

/** The owner's rights decision: allow REUSE for Outscraper in /admin/providers. */
async function allowOutscraperReuse() {
  await prisma.sourceProvider.update({ where: { key: "outscraper" }, data: { permittedUses: ["DISPLAY", "REUSE"] } })
}

describe("data center", () => {
  let admin: { id: string; role: string }
  let customer: { id: string }

  beforeEach(async () => {
    await resetDb()
    await seed()
    const a = await createUser({ role: "ADMIN" })
    admin = { id: a.id, role: "ADMIN" }
    customer = await createUser()
  })

  it("admin sees every real record with stats; demo and merged duplicates are left out", async () => {
    await addBiz({ displayName: "كشري التحرير" })
    await addBiz({ categoryKey: "pharmacies", governorateKey: "cairo", phones: [], website: null })
    await addBiz({ isDemo: true, primarySource: "demo" })
    await addBiz({ status: "MERGED" })
    const stats = await dataCenterStats()
    expect(stats.total).toBe(2)
    expect(stats.coverage.phone).toBe(1)
    expect(stats.coverage.website).toBe(1)
    expect(stats.byGovernorate.map((b) => b.key).sort()).toEqual(["cairo", "giza"])
    expect(stats.growth).toHaveLength(30)
    expect(stats.growth.at(-1)!.count).toBe(2)
    // Outscraper is DISPLAY-only by default: nothing is shareable yet.
    expect(stats.shareable).toBe(0)

    const page = await adminBrowse({ q: "كشري" })
    expect(page.total).toBe(1)
    expect(page.items[0].phones).toEqual(["+201000000000"])
    expect((await adminBrowse({ hasPhone: "false" })).total).toBe(1)
  })

  it("customers need a grant, and only see records whose source rights allow reuse", async () => {
    await addBiz()
    await expect(customerBrowse(customer.id, {})).rejects.toMatchObject({ code: "FORBIDDEN" })
    expect(await getAccess(customer.id)).toBeNull()

    await upsertGrant(admin, { userId: customer.id, leadLimit: 10 })
    expect((await customerBrowse(customer.id, {})).total).toBe(0)

    await allowOutscraperReuse()
    const res = await customerBrowse(customer.id, {})
    expect(res.total).toBe(1)
    // Masked: channels are flags, never values.
    expect(res.items[0].has).toEqual({ phone: true, website: true, email: false, social: false })
    expect(JSON.stringify(res.items[0])).not.toContain("+20100")
    expect(JSON.stringify(res.items[0])).not.toContain("example.com")
    expect((await previewScope({})).shareable).toBe(1)
  })

  it("grant scope limits types and governorates, including sub-types", async () => {
    await allowOutscraperReuse()
    await addBiz({ governorateKey: "giza", categoryKey: "restaurants" })
    await addBiz({ governorateKey: "cairo", categoryKey: "restaurants" })
    await addBiz({ governorateKey: "giza", categoryKey: "pharmacies" })
    await upsertGrant(admin, { userId: customer.id, categoryKeys: ["restaurants"], governorateKeys: ["giza"] })
    expect((await customerBrowse(customer.id, {})).total).toBe(1)
    // An out-of-scope filter is ignored, not widened.
    expect((await customerBrowse(customer.id, { governorateKey: "cairo" })).total).toBe(1)
  })

  it("taking leads creates a normal campaign with full contacts, counts against the limit and is idempotent", async () => {
    await allowOutscraperReuse()
    const a = await addBiz()
    const b = await addBiz()
    const c = await addBiz()
    await upsertGrant(admin, { userId: customer.id, leadLimit: 2 })

    const k = key()
    const first = await takeLeads(customer.id, { businessIds: [a.id] }, k)
    expect(first.taken).toBe(1)
    expect(await takeLeads(customer.id, { businessIds: [a.id] }, k)).toMatchObject({ jobId: first.jobId, replay: true })

    const job = await prisma.searchJob.findUniqueOrThrow({ where: { id: first.jobId } })
    expect(job).toMatchObject({ status: "COMPLETED", actualCharged: 0, reservedCredits: 0, fulfilledCount: 1 })
    expect(job.campaignName).toContain("مركز البيانات")
    const results = await listJobResults(customer.id, first.jobId, {})
    expect(results.total).toBe(1)
    expect(JSON.stringify(results.items[0])).toContain("+201000000000")

    // Already owned leads are skipped and not counted; the limit caps the rest.
    const second = await takeLeads(customer.id, { filters: {}, count: 5 }, key())
    expect(second.taken).toBe(1)
    const access = await getAccess(customer.id)
    expect(access).toMatchObject({ state: "EXHAUSTED", leadsTaken: 2, remaining: 0 })
    await expect(takeLeads(customer.id, { businessIds: [c.id] }, key())).rejects.toMatchObject({ code: "FORBIDDEN" })

    const owned = await prisma.searchResult.findMany({ where: { userId: customer.id }, select: { businessId: true } })
    expect(new Set(owned.map((o) => o.businessId)).size).toBe(2)
    expect([a.id, b.id, c.id]).toEqual(expect.arrayContaining(owned.map((o) => o.businessId)))
    const wallet = await prisma.wallet.findUnique({ where: { userId: customer.id } })
    expect(wallet?.availableCredits ?? 0).toBe(0)
  })

  it("parallel takes never go over the limit", async () => {
    await allowOutscraperReuse()
    for (let i = 0; i < 6; i++) await addBiz()
    await upsertGrant(admin, { userId: customer.id, leadLimit: 3 })
    const settled = await Promise.allSettled([
      takeLeads(customer.id, { filters: {}, count: 3 }, key()),
      takeLeads(customer.id, { filters: {}, count: 3 }, key()),
    ])
    const taken = settled.reduce((s, r) => s + (r.status === "fulfilled" ? r.value.taken : 0), 0)
    expect(taken).toBeLessThanOrEqual(3)
    const g = await prisma.dataCenterGrant.findUniqueOrThrow({ where: { userId: customer.id } })
    expect(g.leadsTaken).toBe(taken)
    expect(await prisma.searchResult.count({ where: { userId: customer.id } })).toBe(taken)
  })

  it("revoking blocks access but keeps the leads already taken; re-granting reopens it", async () => {
    await allowOutscraperReuse()
    const a = await addBiz()
    const grant = await upsertGrant(admin, { userId: customer.id })
    const { jobId } = await takeLeads(customer.id, { businessIds: [a.id] }, key())
    await revokeGrant(admin, grant.id)
    expect(await getAccess(customer.id)).toBeNull()
    await expect(customerBrowse(customer.id, {})).rejects.toMatchObject({ code: "FORBIDDEN" })
    expect((await listJobResults(customer.id, jobId, {})).total).toBe(1)
    const audit = await prisma.auditLog.findMany({ where: { entity: "DataCenterGrant" }, select: { action: true } })
    expect(audit.map((x) => x.action).sort()).toEqual(["DATA_CENTER_GRANT", "DATA_CENTER_REVOKE", "DATA_CENTER_TAKE"])

    await upsertGrant(admin, { userId: customer.id, leadLimit: 5 })
    expect(await getAccess(customer.id)).toMatchObject({ state: "ACTIVE", leadsTaken: 1, remaining: 4 })
  })

  it("expired grants are refused; suppressed, closed and restricted records are never shared", async () => {
    await allowOutscraperReuse()
    await addBiz({ status: "SUPPRESSED" })
    await addBiz({ status: "CLOSED" })
    await addBiz({ displayRestricted: true })
    await addBiz({ primarySource: "yellowpages_eg" })
    await upsertGrant(admin, { userId: customer.id })
    expect((await customerBrowse(customer.id, {})).total).toBe(0)

    await prisma.dataCenterGrant.update({ where: { userId: customer.id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    await expect(customerBrowse(customer.id, {})).rejects.toMatchObject({ code: "EXPIRED" })
    await expect(upsertGrant(admin, { userId: customer.id, expiresAt: new Date(Date.now() - 1000).toISOString() })).rejects.toMatchObject({ code: "VALIDATION_FAILED" })
  })
})
