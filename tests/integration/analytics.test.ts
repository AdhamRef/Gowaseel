import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { prisma } from "@/server/db"
import { createCheckout, submitPaymentProof } from "@/server/payments/orders"
import { approveOrder } from "@/server/payments/review"
import { createSearchJob } from "@/server/search/service"
import { processSearchJob } from "@/server/discovery/processJob"
import { createExport } from "@/server/exports/build"
import { recordEvent, requestContext } from "@/server/analytics/ingest"
import { funnelReport } from "@/server/analytics/report"
import { hashEmail } from "@/server/analytics/meta"
import { createUser, enableVodafoneCash, key, makePng, resetDb, seed } from "./helpers"
import { behaviors, biz, installMockProvider, usePrimary } from "./mockProvider"

/**
 * Phase 6 acceptance: every funnel event fires exactly once per action,
 * payment_approved / Meta Purchase only from the approval, no PII leaves the
 * server, no Meta request without consent, and the admin report reconciles
 * with the raw events.
 */
const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }))
vi.mock("next-auth", async (orig) => ({ ...(await orig<typeof import("next-auth")>()), getServerSession: vi.fn(async () => session.current) }))

const CHECK = { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true }
const ATTR = encodeURIComponent(JSON.stringify({ v: 1, first: { params: { utm_source: "facebook", utm_campaign: "agencies" }, landing: "/for/marketing-agencies", referrer: null, at: "2026-10-20T10:00:00.000Z" }, last: { params: { utm_source: "facebook" }, landing: "/", referrer: null, at: "2026-10-21T10:00:00.000Z" } }))
const ANON = "anon1234567890abcd"
const cookieHeader = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join("; ")
const req = (url: string, body: unknown, cookies: Record<string, string> = {}) =>
  new NextRequest(new URL(url, "http://localhost:3000"), { method: "POST", headers: { "Content-Type": "application/json", cookie: cookieHeader(cookies), "x-forwarded-for": "10.0.0.9" }, body: JSON.stringify(body) } as never)
const ctx = { params: Promise.resolve({}) }
const events = (name: string, userId?: string) => prisma.analyticsEvent.findMany({ where: { name, ...(userId ? { userId } : {}) } })

let metaFetch: ReturnType<typeof vi.fn>
beforeEach(async () => {
  await resetDb()
  await seed()
  await installMockProvider("mock")
  await usePrimary("mock")
  session.current = null
  metaFetch = vi.fn(async () => new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", metaFetch)
  process.env.META_PIXEL_ID = "999"
  process.env.META_CAPI_TOKEN = "test-token"
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.META_PIXEL_ID
  delete process.env.META_CAPI_TOKEN
})

describe("browser events (/api/events)", () => {
  it("without analytics consent only essential funnel steps are counted, with no identifiers; with consent only client events, sanitized", async () => {
    const { POST } = await import("@/app/api/events/route")
    session.current = { user: { id: (await createUser()).id } }
    const body = {
      anonymousId: ANON, sessionId: "sess1234567890",
      events: [
        { name: "landing_page_view", path: "/", props: { placement: "home", phone: "01012345678" } },
        { name: "faq_opened", path: "/", props: { label: "refund" } },
        { name: "payment_approved", props: { amountMinor: 1 } },
      ],
    }
    expect(await (await POST(req("/api/events", body, { gw_attr: ATTR, gw_exp: "heroV4:C" }), ctx)).json()).toMatchObject({ accepted: 1, reason: "essential_only" })
    const anon = await prisma.analyticsEvent.findMany()
    expect(anon).toHaveLength(1)
    expect(anon[0]).toMatchObject({ name: "landing_page_view", source: "client", userId: null, anonymousId: null, sessionId: null, props: { placement: "home" } })
    expect(anon[0].utm ?? null).toBeNull()
    expect(anon[0].variants ?? null).toBeNull()
    expect(await (await POST(req("/api/events", { events: [{ name: "faq_opened" }] }), ctx)).json()).toMatchObject({ accepted: 0, reason: "no_consent" })
    await prisma.analyticsEvent.deleteMany({})
    session.current = null

    const res = await POST(
      req("/api/events", {
        anonymousId: ANON,
        events: [
          { name: "landing_page_view", path: "/for/marketing-agencies", props: { placement: "industry", industry: "marketing-agencies", email: "x@y.com" } },
          { name: "payment_approved", props: { amountMinor: 999999 } },
          { name: "made_up", props: {} },
          { name: "campaign_configured", props: { label: "اتصل 01012345678", category: "restaurants" } },
        ],
      }, { gw_consent: "a1m0", gw_attr: ATTR, gw_exp: "heroV4:C|color:A" }),
      ctx,
    )
    expect(await res.json()).toMatchObject({ accepted: 2 })
    const stored = await prisma.analyticsEvent.findMany({ orderBy: { createdAt: "asc" } })
    expect(stored.map((e) => e.name)).toEqual(["landing_page_view", "campaign_configured"])
    expect(stored[0]).toMatchObject({ source: "client", anonymousId: ANON, props: { placement: "industry", industry: "marketing-agencies" }, utm: { source: "facebook", campaign: "agencies" }, variants: { heroV4: "C" } })
    expect(stored[1].props).toEqual({ category: "restaurants" })
    expect(JSON.stringify(stored)).not.toMatch(/x@y\.com|01012345678/)
  })
})

describe("registration: attribution + identity stitching", () => {
  it("email sign-up saves attribution, records registration once and stitches the anonymous history", async () => {
    await recordEvent({ name: "landing_page_view", source: "client", anonymousId: ANON })
    await recordEvent({ name: "preview_viewed", source: "client", anonymousId: ANON })
    const signup = await import("@/app/api/auth/signup/route")
    const cookies = { gw_consent: "a1m1", gw_aid: ANON, gw_attr: ATTR, gw_exp: "heroV4:A|color:B" }
    const res = await signup.POST(req("/api/auth/signup", { name: "سارة", email: "track@test.local", password: "password123", acceptTerms: true }, cookies), ctx)
    expect(res.status).toBe(200)
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "track@test.local" } })
    expect(user.attribution).toMatchObject({ utm: { source: "facebook" }, variants: { heroV4: "A" }, first: { landing: "/for/marketing-agencies" } })
    expect(JSON.stringify(user.attribution)).not.toContain("consent")
    const reg = await events("registration_completed")
    expect(reg).toHaveLength(1)
    expect(reg[0]).toMatchObject({ userId: user.id, source: "server", props: { method: "email" }, utm: { source: "facebook" } })
    // Anonymous pre-signup events now belong to the user.
    expect(await prisma.analyticsEvent.count({ where: { anonymousId: ANON, userId: user.id } })).toBe(3)
    // Phase 1: marketing consent → Meta CompleteRegistration via CAPI, with the id the browser Pixel uses.
    expect(metaFetch).toHaveBeenCalledTimes(1)
    const payload = JSON.parse(String((metaFetch.mock.calls[0] as unknown as [string, RequestInit])[1].body))
    expect(payload.data[0]).toMatchObject({ event_name: "CompleteRegistration", event_id: `registration_${user.id}`, user_data: { em: [hashEmail("track@test.local")] } })
    expect(JSON.stringify(payload)).not.toContain("track@test.local")
  })
})

describe("payments: exactly once, purchase only on approval", () => {
  it("payment_started once per order, proof ≠ purchase, payment_approved + Meta Purchase once, repeat purchase on the second order", async () => {
    const admin = await createUser({ role: "ADMIN" })
    await enableVodafoneCash(admin.id)
    const u = await createUser({ email: "buyer@test.local" })
    const rc = requestContext((n) => ({ gw_consent: "a1m1", gw_attr: ATTR, gw_exp: "heroV4:C|color:B", _fbp: "fb.1.1700000000000.42" } as Record<string, string>)[n])
    const k = key()
    const order = await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, k, { attribution: rc.attribution })
    await createCheckout(u.id, { kind: "CREDITS", packageKey: "basic" }, k, { attribution: rc.attribution }) // idempotent replay
    expect(await events("payment_started", u.id)).toHaveLength(1)
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })).attribution).toMatchObject({ consent: { marketing: true }, fbp: "fb.1.1700000000000.42", utm: { source: "facebook" } })

    await submitPaymentProof(u.id, order.id, makePng(64, 64, 11), {})
    expect(await events("payment_proof_submitted", u.id)).toHaveLength(1)
    expect(await events("payment_approved")).toHaveLength(0)
    expect(metaFetch).not.toHaveBeenCalled()

    await approveOrder({ id: admin.id, role: "ADMIN" }, order.id, { verifiedAmountMinor: 39900, checklist: CHECK })
    await expect(approveOrder({ id: admin.id, role: "ADMIN" }, order.id, { verifiedAmountMinor: 39900, checklist: CHECK })).rejects.toMatchObject({ code: "ALREADY_PROCESSED" })
    const approved = await events("payment_approved", u.id)
    expect(approved).toHaveLength(1)
    expect(approved[0]).toMatchObject({ source: "server", dedupeKey: `payment_approved:${order.id}`, props: { orderId: order.id, amountMinor: 39900, currency: "EGP", packageKey: "basic" }, utm: { source: "facebook" }, variants: { heroV4: "C" } })
    expect(await events("repeat_purchase_completed", u.id)).toHaveLength(0)

    expect(metaFetch).toHaveBeenCalledTimes(1)
    const [url, init] = metaFetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain("/999/events")
    const payload = JSON.parse(String(init.body))
    expect(payload.data[0]).toMatchObject({ event_name: "Purchase", event_id: `purchase_${order.id}`, user_data: { em: [hashEmail("buyer@test.local")], fbp: "fb.1.1700000000000.42" } })
    expect(String(init.body)).not.toContain("buyer@test.local")

    // Second purchase without marketing consent → repeat event, but NO Meta call.
    const noMkt = requestContext((n) => ({ gw_consent: "a1m0" } as Record<string, string>)[n])
    const second = await createCheckout(u.id, { kind: "CREDITS", packageKey: "growth" }, key(), { attribution: noMkt.attribution })
    await submitPaymentProof(u.id, second.id, makePng(64, 64, 12), {})
    await approveOrder({ id: admin.id, role: "ADMIN" }, second.id, { verifiedAmountMinor: 79900, checklist: CHECK })
    expect(await events("payment_approved", u.id)).toHaveLength(2)
    expect(await events("repeat_purchase_completed", u.id)).toHaveLength(1)
    expect(metaFetch).toHaveBeenCalledTimes(1)
  })
})

describe("first campaign / first export — once per customer", () => {
  it("only the first successful PAID campaign and the first non-empty export count", async () => {
    const u = await createUser({ credits: 50 })
    const Q = { intent: "BUSINESS" as const, categoryKey: "restaurants", governorateKey: "cairo", requirePhone: false, requireWebsite: false }
    const run = async (mode: "PAID" | "PREVIEW", n: number) => {
      behaviors.mock.pages = [Array.from({ length: n }, () => biz())]
      const job = await createSearchJob(u.id, { ...Q, mode, requestedCount: n }, key())
      await processSearchJob(job.id, { workerId: "t", sleep: async () => {} })
      return job
    }
    await run("PREVIEW", 2)
    expect(await events("first_campaign_completed", u.id)).toHaveLength(0)
    const first = await run("PAID", 2)
    await run("PAID", 2)
    const fc = await events("first_campaign_completed", u.id)
    expect(fc).toHaveLength(1)
    expect(fc[0].props).toMatchObject({ jobId: first.id, delivered: 2 })

    await createExport(u.id, { jobId: first.id }, "CSV")
    await createExport(u.id, { jobId: first.id }, "XLSX")
    const fe = await events("first_export_completed", u.id)
    expect(fe).toHaveLength(1)
    expect(fe[0].props).toMatchObject({ format: "CSV", rows: 2 })
  })
})

describe("admin funnel report reconciles with raw events", () => {
  it("step actors, KPIs, revenue, repeat rate, cost per customer and filters", async () => {
    const day = new Date()
    const users = await Promise.all([createUser(), createUser(), createUser()])
    const fb = { source: "facebook", medium: null, campaign: null }
    const direct = { source: "direct", medium: null, campaign: null }
    // 4 visitors land (3 from facebook), 3 start, 2 configure+preview; 2 register; 2 start paying; 2 approved (1 repeat).
    for (const [i, a] of ["v1", "v2", "v3", "v4"].entries()) {
      await recordEvent({ name: "landing_page_view", source: "client", anonymousId: `anon-${a}-xxxx`, utm: i < 3 ? fb : direct, variants: { heroV4: i % 2 ? "C" : "A" } })
      await recordEvent({ name: "landing_page_view", source: "client", anonymousId: `anon-${a}-xxxx`, utm: i < 3 ? fb : direct, variants: { heroV4: i % 2 ? "C" : "A" } }) // revisit
    }
    for (const a of ["v1", "v2", "v3"]) await recordEvent({ name: "onboarding_started", source: "client", anonymousId: `anon-${a}-xxxx`, utm: fb, variants: { heroV4: "A" } })
    for (const a of ["v1", "v2"]) {
      await recordEvent({ name: "campaign_configured", source: "client", anonymousId: `anon-${a}-xxxx`, utm: fb })
      await recordEvent({ name: "strategy_viewed", source: "client", anonymousId: `anon-${a}-xxxx`, utm: fb })
    }
    // v1 → users[0], v2 → users[1] (stitched identities)
    await prisma.analyticsEvent.updateMany({ where: { anonymousId: "anon-v1-xxxx" }, data: { userId: users[0].id } })
    await prisma.analyticsEvent.updateMany({ where: { anonymousId: "anon-v2-xxxx" }, data: { userId: users[1].id } })
    for (const u of users.slice(0, 2)) {
      await recordEvent({ name: "registration_completed", source: "server", userId: u.id, dedupeKey: `registration_completed:${u.id}`, utm: fb })
      await recordEvent({ name: "payment_started", source: "server", userId: u.id, utm: fb })
      await recordEvent({ name: "payment_approved", source: "server", userId: u.id, dedupeKey: `payment_approved:${u.id}-1`, props: { amountMinor: 39900 }, utm: fb })
    }
    await recordEvent({ name: "payment_approved", source: "server", userId: users[0].id, dedupeKey: `payment_approved:${users[0].id}-2`, props: { amountMinor: 79900 }, utm: fb })
    await recordEvent({ name: "repeat_purchase_completed", source: "server", userId: users[0].id, dedupeKey: `repeat:${users[0].id}`, props: { amountMinor: 79900 }, utm: fb })
    await prisma.adSpend.create({ data: { day: new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate())), source: "facebook", amountMinor: 100000, createdById: users[2].id } })

    const from = new Date(day.getTime() - 86400_000)
    const to = new Date(day.getTime() + 86400_000)
    const r = await funnelReport({ from, to })
    const step = (n: string) => r.steps.find((s) => s.name === n)!
    // Reconcile against raw counts.
    const raw = await prisma.analyticsEvent.findMany()
    const actors = (n: string) => new Set(raw.filter((e) => e.name === n).map((e) => e.userId ?? `a:${e.anonymousId}`)).size
    for (const s of r.steps) expect(s.actors, s.name).toBe(actors(s.name))
    for (const s of r.steps) expect(s.events, s.name).toBe(raw.filter((e) => e.name === s.name).length)
    expect(step("landing_page_view")).toMatchObject({ actors: 4, events: 8 })
    expect(step("onboarding_started")).toMatchObject({ actors: 3, fromPrevious: 0.75, dropOff: 1 })
    expect(r.kpis.landingToOnboarding).toEqual({ from: 4, to: 3, rate: 0.75 })
    expect(r.kpis.strategyToRegistration).toEqual({ from: 2, to: 2, rate: 1 })
    expect(r.kpis.paymentToApproved).toEqual({ from: 2, to: 2, rate: 1 })
    expect(r.money).toMatchObject({ revenueMinor: 39900 * 2 + 79900, approvedCustomers: 2, revenuePerCustomerMinor: Math.round((39900 * 2 + 79900) / 2), repeatCustomers: 1, repeatRate: 0.5, adSpendMinor: 100000, costPerApprovedCustomerMinor: 50000 })

    const direct1 = await funnelReport({ from, to, source: "direct" })
    expect(direct1.steps[0].actors).toBe(1)
    expect(direct1.money.approvedCustomers).toBe(0)
    expect(direct1.money.adSpendMinor).toBe(0)
    const heroB = await funnelReport({ from, to, experiment: { key: "heroV4", variant: "C" } })
    expect(heroB.steps[0].actors).toBe(2)
    expect(r.byVariant.find((v) => v.experiment === "heroV4" && v.variant === "A")).toMatchObject({ landing: 2, smallSample: true })
    expect(r.bySource.find((s) => s.source === "facebook")).toMatchObject({ landing: 3, registrations: 2, approvedCustomers: 2, revenueMinor: 39900 * 2 + 79900 })
  })
})
