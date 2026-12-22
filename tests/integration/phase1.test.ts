import { randomUUID } from "crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { prisma } from "@/server/db"
import { setConfig } from "@/server/config/adminConfig"
import { DEFAULT_SUPPORT_CONFIG } from "@/server/config/defaults"
import { resetEnvCache } from "@/server/env"
import { normalizeName } from "@/server/normalize/arabic"
import { setMailerForTests, type MailMessage } from "@/server/notify"
import { createCheckout, getOwnedOrder, presentOrderForUser, submitPaymentProof } from "@/server/payments/orders"
import { approveOrder } from "@/server/payments/review"
import { paymentQueueSummary, PAYMENT_PROOF_ALERT } from "@/server/payments/alerts"
import { listUnpaidOrders, nextPendingOrderId, queueExtras, sendUnpaidReminders, usersById } from "@/server/payments/admin-queue"
import { createPlan, generatePlan, getPlanCoverage, selectPlanPackage, type PlanViewer } from "@/server/plans/service"
import { clearCoverageCache } from "@/server/plans/coverage"
import { getDashboardNextSteps } from "@/server/dashboard/summary"
import { setProspectStatus } from "@/server/search/results"
import { setWhatsappPreference } from "@/server/whatsapp"
import { createUser, enableVodafoneCash, key, makePng, resetDb, seed } from "./helpers"

/** Phase 1 (money and activation) — server features. */

const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }))
vi.mock("next-auth", async (orig) => ({ ...(await orig<typeof import("next-auth")>()), getServerSession: vi.fn(async () => session.current) }))

const CHECK = { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true }
const ctx = { params: Promise.resolve({}) }
const post = (url: string, body: unknown) =>
  new NextRequest(new URL(url, "http://localhost:3000"), { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": `10.1.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` }, body: JSON.stringify(body) } as never)

let admin: { id: string; role: string }
let sent: MailMessage[]
beforeEach(async () => {
  await resetDb()
  await seed()
  clearCoverageCache()
  const a = await createUser({ role: "ADMIN", email: "boss@test.local" })
  admin = { id: a.id, role: "ADMIN" }
  sent = []
  setMailerForTests(async (m) => {
    sent.push(m)
    return true
  })
  session.current = null
})
afterEach(() => {
  setMailerForTests(null)
  delete process.env.ADMIN_EMAILS
  resetEnvCache()
})

async function proofOrder(userId: string, packageKey = "basic", seedPx = Math.floor(Math.random() * 1000)) {
  const order = await createCheckout(userId, { kind: "CREDITS", packageKey }, key())
  await submitPaymentProof(userId, order.id, makePng(64, 64, seedPx), {})
  return getOwnedOrder(userId, order.id)
}

describe("1. payment-proof alerts", () => {
  it("every proof notifies admins in-app and by email (ADMIN_EMAILS + setting); the summary shows count + oldest age", async () => {
    process.env.ADMIN_EMAILS = "owner@test.local, Owner@test.local; bad-address"
    resetEnvCache()
    await setConfig("support", { ...DEFAULT_SUPPORT_CONFIG, alertEmails: ["ops@test.local"], reviewWindowMinutes: 60 }, admin)
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    await prisma.user.update({ where: { id: u.id }, data: { name: "سارة أحمد" } })
    const order = await proofOrder(u.id)

    const n = await prisma.notification.findMany({ where: { type: PAYMENT_PROOF_ALERT } })
    expect(n).toHaveLength(1)
    expect(n[0]).toMatchObject({ userId: admin.id, link: `/admin/payments/${order.id}` })
    expect(n[0].title).toContain(order.reference)
    expect(n[0].title).toContain("399")
    expect(sent.map((m) => m.to).sort()).toEqual(["ops@test.local", "owner@test.local"])
    expect(sent[0].text).toContain(`/admin/payments/${order.id}`)

    // Make it 45 minutes old → "warn" (half of the 60-minute window).
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { waitingSince: new Date(Date.now() - 45 * 60_000) } })
    const s = await paymentQueueSummary()
    expect(s).toMatchObject({ pendingReview: 1, needsInfo: 0, oldestOrderId: order.id, oldestLevel: "warn", reviewWindowMinutes: 60 })
    expect(s.oldestWaitingMinutes).toBeGreaterThanOrEqual(45)
  })

  it("a broken mail layer never breaks the upload", async () => {
    process.env.ADMIN_EMAILS = "owner@test.local"
    resetEnvCache()
    setMailerForTests(async () => {
      throw new Error("SMTP down")
    })
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const order = await proofOrder(u.id)
    expect(order.status).toBe("PENDING_REVIEW")
    expect(await prisma.notification.count({ where: { type: PAYMENT_PROOF_ALERT } })).toBe(1)
  })
})

describe("2. admin payments queue", () => {
  it("exposes waiting time, proof thumbnail and expected amount; one-click amount approval; next order for auto-advance", async () => {
    await enableVodafoneCash(admin.id)
    const u1 = await createUser()
    const u2 = await createUser()
    const first = await proofOrder(u1.id, "basic", 1)
    const second = await proofOrder(u2.id, "growth", 2)
    await prisma.paymentOrder.update({ where: { id: first.id }, data: { waitingSince: new Date(Date.now() - 300 * 60_000) } })

    const orders = await prisma.paymentOrder.findMany({ where: { id: { in: [first.id, second.id] } } })
    const extras = await queueExtras(orders, await usersById(orders.map((o) => o.userId)))
    const x = extras.get(first.id)!
    expect(x).toMatchObject({ expectedAmountMinor: 39900, waitingLevel: "late" })
    expect(x.waitingMinutes).toBeGreaterThanOrEqual(300)
    expect(x.proof?.thumbnailUrl).toMatch(new RegExp(`^/api/admin/payments/${first.id}/screenshot/[a-f0-9]{24}$`))
    expect(x.buyerWhatsapp).toBeNull()

    expect(await nextPendingOrderId()).toBe(first.id)
    expect(await nextPendingOrderId(first.id)).toBe(second.id)

    // «المبلغ مطابق»: no typed amount, checklist still required.
    await expect(approveOrder(admin, first.id, { useExpectedAmount: true })).rejects.toBeTruthy()
    await expect(approveOrder(admin, first.id, { checklist: CHECK })).rejects.toBeTruthy()
    const approved = await approveOrder(admin, first.id, { useExpectedAmount: true, checklist: CHECK })
    expect(approved).toMatchObject({ status: "APPROVED", verifiedAmountMinor: 39900 })
    expect(await nextPendingOrderId(first.id)).toBe(second.id)
    // A typed wrong amount is still refused.
    await expect(approveOrder(admin, second.id, { verifiedAmountMinor: 100, useExpectedAmount: true, checklist: CHECK })).rejects.toMatchObject({ code: "AMOUNT_MISMATCH" })
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { entityId: first.id, action: "PAYMENT_APPROVED" } })
    expect(audit.meta).toMatchObject({ checklist: { oneClickAmount: true } })
    const ev = await prisma.analyticsEvent.findFirstOrThrow({ where: { name: "payment_approved" } })
    expect((ev.props as { minutesFromProof?: number }).minutesFromProof).toBeGreaterThanOrEqual(300)
  })

  it("the admin payments route returns items with Phase 1 fields and nextPendingOrderId; POST decisions return the next id", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const a = await proofOrder(u.id, "basic", 3)
    const b = await proofOrder(u.id, "growth", 4)
    session.current = { user: { id: admin.id } }
    const list = await import("@/app/api/admin/payments/route")
    const res = await list.GET(new NextRequest(new URL("/api/admin/payments", "http://localhost:3000")), ctx)
    const body = await res.json()
    expect(body.summary.pendingReview).toBe(2)
    expect(body.nextPendingOrderId).toBe(a.id)
    expect(body.items[0]).toMatchObject({ id: a.id, expectedAmountMinor: 39900, proof: { version: 1 } })
    expect(body.items[0].waitingSince).toBeTruthy()

    const detail = await import("@/app/api/admin/payments/[orderId]/route")
    const r = await detail.POST(post(`/api/admin/payments/${a.id}`, { action: "APPROVE", data: { useExpectedAmount: true, checklist: CHECK } }), { params: Promise.resolve({ orderId: a.id }) })
    expect(await r.json()).toMatchObject({ order: { id: a.id, status: "APPROVED" }, nextPendingOrderId: b.id })
  })
})

describe("3. optional WhatsApp at signup", () => {
  it("normalizes an Egyptian mobile to +20, stores the opt-in, rejects bad numbers and opt-in without a number", async () => {
    const signup = await import("@/app/api/auth/signup/route")
    const base = { name: "منى", password: "password123", acceptTerms: true }
    const ok = await signup.POST(post("/api/auth/signup", { ...base, email: "wa1@test.local", phone: "٠١٠ ١٢٣٤ ٥٦٧٨", whatsappOptIn: true }), ctx)
    expect(ok.status).toBe(200)
    const u = await prisma.user.findUniqueOrThrow({ where: { email: "wa1@test.local" } })
    expect(u).toMatchObject({ phone: "+201012345678", whatsappOptIn: true })
    expect(u.whatsappOptInAt).toBeInstanceOf(Date)
    expect(await prisma.analyticsEvent.count({ where: { name: "whatsapp_opted_in", userId: u.id } })).toBe(1)

    const bad = await signup.POST(post("/api/auth/signup", { ...base, email: "wa2@test.local", phone: "0223456789", whatsappOptIn: true }), ctx)
    expect(bad.status).toBe(400)
    expect((await bad.json()).error).toMatchObject({ code: "VALIDATION_FAILED", details: { field: "phone" } })
    const noNumber = await signup.POST(post("/api/auth/signup", { ...base, email: "wa3@test.local", whatsappOptIn: true }), ctx)
    expect(noNumber.status).toBe(400)
    const none = await signup.POST(post("/api/auth/signup", { ...base, email: "wa4@test.local" }), ctx)
    expect(none.status).toBe(200)
    expect(await prisma.user.findUniqueOrThrow({ where: { email: "wa4@test.local" } })).toMatchObject({ phone: null, whatsappOptIn: false })
  })

  it("an opted-in buyer gets a wa.me follow-up link in the admin queue; clearing the preference removes it", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    await setWhatsappPreference(u.id, { phone: "01112345678", whatsappOptIn: true })
    const order = await proofOrder(u.id)
    const x = (await queueExtras([await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })], await usersById([u.id]))).get(order.id)!
    expect(x.buyerWhatsapp).toBe("+201112345678")
    expect(x.followUpLink).toMatch(/^https:\/\/wa\.me\/201112345678\?text=/)
    expect(decodeURIComponent(x.followUpLink!.split("text=")[1])).toContain(order.reference)
    await setWhatsappPreference(u.id, { phone: null, whatsappOptIn: false })
    const y = (await queueExtras([await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })], await usersById([u.id]))).get(order.id)!
    expect(y.followUpLink).toBeNull()
  })
})

async function addBiz(over: Record<string, unknown> = {}) {
  const name = (over.displayName as string) ?? `مطعم ${randomUUID().slice(0, 6)}`
  return prisma.business.create({
    data: {
      uid: randomUUID(), displayName: name, normalizedName: normalizeName(name), categoryKey: "restaurants", rawCategories: [],
      governorateKey: "giza", cityKey: null, phones: ["+201012345682"], emails: [], socialLinks: [], website: "https://example.com",
      primarySource: "outscraper", sourceRating: 4.4, ...over,
    },
  })
}

async function readyPlan(v: PlanViewer, answers: Record<string, unknown> = {}) {
  const draft = await createPlan(v, { offer: "إدارة سوشيال ميديا للمطاعم", categoryKeys: ["restaurants"], governorateKey: "giza", ...answers })
  return generatePlan(v, draft.id)
}

describe("4. coverage estimate", () => {
  it("returns an honest band from real records with 3 masked samples (never a full phone number)", async () => {
    const u = await createUser()
    const v: PlanViewer = { userId: u.id, anonHash: null, ip: "10.0.0.1" }
    for (let i = 0; i < 60; i++) await addBiz()
    await addBiz({ displayName: "مطعم النيل الأزرق للمشويات", phones: ["+201098765482"] })
    await addBiz({ governorateKey: "cairo" }) // other area
    await addBiz({ isDemo: true }) // demo never mixes with real
    await addBiz({ status: "CLOSED" })
    const plan = await readyPlan(v)
    const c = await getPlanCoverage(v, plan.id)
    expect(c).toMatchObject({ demo: false, level: "medium", count: 61, band: { min: 50 }, method: "stored_records", source: "gomexo_database" })
    expect(c.band.labelAr).toContain("50")
    expect(c.samples).toHaveLength(3)
    for (const s of c.samples) {
      expect(s.phoneMasked).toMatch(/^010 •••• ••\d\d$/)
      expect(s.name).toContain("•••")
      expect(s.source).toBeTruthy()
      expect(new Date(s.collectedAt).getTime()).toBeGreaterThan(0)
    }
    const json = JSON.stringify(c)
    expect(json).not.toMatch(/\+?20?1[0125]\d{8}/)
    expect(json).not.toContain("النيل الأزرق للمشويات")
    expect(json).not.toContain("example.com")
    expect(c.asOf).toBeTruthy()
    expect(c.suggestedPackageKey).toBeNull()
  })

  it("zero real records → honest none state; only demo records → flagged demo; other people's plans are not reachable", async () => {
    const u = await createUser()
    const v: PlanViewer = { userId: u.id, anonHash: null, ip: "10.0.0.2" }
    const plan = await readyPlan(v, { categoryKeys: ["pharmacies"], governorateKey: "aswan" })
    const none = await getPlanCoverage(v, plan.id)
    expect(none).toMatchObject({ level: "none", count: 0, demo: false, samples: [], suggestedPackageKey: "basic" })

    clearCoverageCache()
    await addBiz({ categoryKey: "pharmacies", governorateKey: "aswan", isDemo: true })
    const demo = await getPlanCoverage(v, plan.id)
    expect(demo).toMatchObject({ demo: true, level: "low", count: 1, suggestedPackageKey: "basic" })

    const other = await createUser()
    await expect(getPlanCoverage({ userId: other.id, anonHash: null, ip: null }, plan.id)).rejects.toMatchObject({ code: "NOT_FOUND" })
  })

  it("GET /api/plans/[id]?include=coverage returns plan + coverage", async () => {
    const u = await createUser()
    session.current = { user: { id: u.id } }
    const plan = await readyPlan({ userId: u.id, anonHash: null, ip: null })
    await addBiz()
    const r = await import("@/app/api/plans/[id]/route")
    const res = await r.GET(new NextRequest(new URL(`/api/plans/${plan.id}?include=coverage`, "http://localhost:3000"), { headers: { "x-forwarded-for": "10.9.9.9" } } as never), { params: Promise.resolve({ id: plan.id }) })
    const body = await res.json()
    expect(body.plan.id).toBe(plan.id)
    expect(body.coverage).toMatchObject({ planId: plan.id, count: 1, level: "low" })
  })
})

describe("5–6. saved unpaid plan + buyer order presenter", () => {
  it("dashboard shows planReady with the plan summary and package; the order presenter carries support settings, plan and recommended package", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const v: PlanViewer = { userId: u.id, anonHash: null, ip: null }
    const plan = await readyPlan(v)
    await selectPlanPackage(v, plan.id, "growth")
    expect(await prisma.analyticsEvent.count({ where: { name: "package_selected", userId: u.id } })).toBe(1)

    let { state } = await getDashboardNextSteps(u.id)
    expect(state).toMatchObject({ kind: "planReady", order: null, plan: { id: plan.id, packageKey: "growth", label: "مطاعم · الجيزة" }, href: `/start/continue?plan=${plan.id}&package=growth` })

    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "growth", audiencePlanId: plan.id }, key())
    ;({ state } = await getDashboardNextSteps(u.id))
    expect(state).toMatchObject({ kind: "planReady", order: { id: order.id, status: "AWAITING_TRANSFER", amountMinor: order.amountMinor }, href: `/dashboard/billing/${order.id}` })

    // No settings yet → everything that needs one is null (UI hides it).
    let view = await presentOrderForUser(order)
    expect(view.support).toMatchObject({ receiverName: "Test Recipient", wallet: "01000000000", supportHours: null, reviewWindowMinutes: null, whatsappNumber: null, whatsappLink: null })
    expect(view.plan).toMatchObject({ id: plan.id, label: "مطاعم · الجيزة", packageKey: "growth" })
    expect(view.recommendedPackageKey).toBe("growth")
    expect(view.waitingSince).toBeNull()

    await setConfig("support", { ...DEFAULT_SUPPORT_CONFIG, businessWhatsapp: "+20 155 000 0000", supportHoursAr: "من الأحد للخميس", reviewWindowMinutes: 120 }, admin)
    view = await presentOrderForUser(order)
    expect(view.support).toMatchObject({ supportHours: "من الأحد للخميس", reviewWindowMinutes: 120, whatsappNumber: "+20 155 000 0000" })
    expect(view.support.whatsappLink).toMatch(/^https:\/\/wa\.me\/201550000000\?text=/)
    expect(decodeURIComponent(view.support.whatsappLink!)).toContain(order.reference)

    // After the payment is approved the user is no longer "unpaid".
    await submitPaymentProof(u.id, order.id, makePng(64, 64, 77), {})
    await approveOrder(admin, order.id, { useExpectedAmount: true, checklist: CHECK })
    ;({ state } = await getDashboardNextSteps(u.id))
    expect(state.kind).not.toBe("planReady")
  })
})

describe("7. unpaid-order recovery", () => {
  it("lists 2h/24h unpaid orders with follow-up links and emails each stage once (24h implies 2h)", async () => {
    await enableVodafoneCash(admin.id)
    const u = await createUser({ email: "slow@test.local" })
    await setWhatsappPreference(u.id, { phone: "01012345678", whatsappOptIn: true })
    const fresh = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, key())
    const old = await createCheckout(u.id, { kind: "CREDITS", packageKey: "growth" }, key())
    const veryOld = await createCheckout(u.id, { kind: "CREDITS", packageKey: "scale" }, key())
    await prisma.paymentOrder.update({ where: { id: old.id }, data: { createdAt: new Date(Date.now() - 3 * 3600_000) } })
    await prisma.paymentOrder.update({ where: { id: veryOld.id }, data: { createdAt: new Date(Date.now() - 30 * 3600_000) } })

    const list = await listUnpaidOrders()
    expect(list.items.map((i) => [i.id, i.stage])).toEqual([[veryOld.id, "24h"], [old.id, "2h"]])
    expect(list.items.some((i) => i.id === fresh.id)).toBe(false)
    expect(list.items[0].followUpLink).toMatch(/^https:\/\/wa\.me\/201012345678\?text=/)
    expect(list.counts).toEqual({ "2h": 1, "24h": 1 })

    sent = []
    const r1 = await sendUnpaidReminders()
    expect(r1).toMatchObject({ sent: 2, mailConfigured: true })
    expect(sent.every((m) => m.to === "slow@test.local")).toBe(true)
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: veryOld.id } })).remindersSent.sort()).toEqual(["24h", "2h"])
    const r2 = await sendUnpaidReminders()
    expect(r2.sent).toBe(0)

    // A failing transport doesn't mark the stage (a later sweep retries).
    await prisma.paymentOrder.update({ where: { id: old.id }, data: { createdAt: new Date(Date.now() - 25 * 3600_000) } })
    setMailerForTests(async () => false)
    expect((await sendUnpaidReminders()).sent).toBe(0)
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: old.id } })).remindersSent).toEqual(["2h"])
  })

  it("without SMTP nothing is sent and the list still works", async () => {
    setMailerForTests(null)
    await enableVodafoneCash(admin.id)
    const u = await createUser()
    const o = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, key())
    await prisma.paymentOrder.update({ where: { id: o.id }, data: { createdAt: new Date(Date.now() - 3 * 3600_000) } })
    expect(await sendUnpaidReminders()).toMatchObject({ sent: 0, mailConfigured: false })
    const list = await listUnpaidOrders()
    expect(list.items).toHaveLength(1)
    expect(list.items[0].followUpLink).toBeNull()
  })
})

describe("8. lead_status_changed", () => {
  it("is recorded server-side once per real change, with the job id and whether it was the customer's first", async () => {
    const u = await createUser()
    const job = await prisma.searchJob.create({
      data: { userId: u.id, intent: "BUSINESS", filters: {}, queryHash: "h", requestedCount: 2, estimatedCost: 0, idempotencyKey: key(), providerSnapshot: {} },
    })
    const [b1, b2] = [await addBiz(), await addBiz()]
    const r1 = await prisma.searchResult.create({ data: { searchJobId: job.id, userId: u.id, businessId: b1.id, visibility: "UNLOCKED", position: 1 } })
    const r2 = await prisma.searchResult.create({ data: { searchJobId: job.id, userId: u.id, businessId: b2.id, visibility: "UNLOCKED", position: 2 } })
    await setProspectStatus(u.id, r1.id, "CONTACTED")
    await setProspectStatus(u.id, r1.id, "CONTACTED") // no change → no event
    await setProspectStatus(u.id, r2.id, "INTERESTED")
    const ev = await prisma.analyticsEvent.findMany({ where: { name: "lead_status_changed", userId: u.id }, orderBy: { createdAt: "asc" } })
    expect(ev).toHaveLength(2)
    expect(ev[0].props).toMatchObject({ jobId: job.id, status: "CONTACTED", label: "NEW", first: true })
    expect(ev[1].props).toMatchObject({ status: "INTERESTED", first: false })
  })
})
