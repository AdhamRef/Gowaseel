import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { prisma } from "@/server/db"
import { grantCredits } from "@/server/credits/wallet"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { makeDraft, normalizeDraft } from "@/lib/client/campaign-draft"
import { resetDb, seed } from "./helpers"
import { installMockProvider, usePrimary } from "./mockProvider"

// Route-level auth: control the session NextAuth returns.
const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }))
vi.mock("next-auth", async (orig) => ({ ...(await orig<typeof import("next-auth")>()), getServerSession: vi.fn(async () => session.current) }))

const req = (url: string, body: unknown) =>
  new NextRequest(new URL(url, "http://localhost:3000"), { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" }, body: JSON.stringify(body) } as never)
const ctx = { params: Promise.resolve({}) }

/** What /start leaves in localStorage, round-tripped through JSON like the browser does. */
function storedDraft(extra: Partial<Parameters<typeof makeDraft>[0]> = {}) {
  const d = makeDraft({
    industry: "marketing-agencies",
    seller: "شركة تسويق",
    offer: "إدارة صفحات السوشيال ميديا",
    businessName: "بوست ميديا",
    categoryKey: "restaurants",
    keywords: null,
    governorateKey: "giza",
    cityKey: null,
    count: 50,
    step: 4,
    source: "start",
    ...extra,
  })
  return normalizeDraft(JSON.parse(JSON.stringify(d)))!
}

/** Same body ContinueView posts. */
const payload = (d: ReturnType<typeof storedDraft>, acceptTerms?: boolean) => ({
  offer: d.offer, businessName: d.businessName, seller: d.seller, categoryKey: d.categoryKey, keywords: d.keywords,
  governorateKey: d.governorateKey, cityKey: d.cityKey, count: d.count, ...(acceptTerms ? { acceptTerms } : {}),
})

async function applyDraft(body: unknown) {
  const { POST } = await import("@/app/api/funnel/apply-draft/route")
  const res = await POST(req("/api/funnel/apply-draft", body), ctx)
  return { status: res.status, data: await res.json() }
}

beforeEach(async () => {
  await resetDb()
  await seed()
  session.current = null
})

describe("draft → signup → profile + prefilled builder", () => {
  it("email sign-up: applies the draft once, never re-asks, opens the builder at «how»", async () => {
    // A real (non-demo) source: the free preview starts by itself.
    await installMockProvider("mock")
    await usePrimary("mock")
    const signup = await import("@/app/api/auth/signup/route")
    const res = await signup.POST(req("/api/auth/signup", { name: "سارة", email: "funnel@test.local", password: "password123", acceptTerms: true }), ctx)
    expect(res.status).toBe(200)
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "funnel@test.local" } })
    expect(user.hasCompletedOnboarding).toBe(false)

    expect((await applyDraft(payload(storedDraft()))).status).toBe(401)
    session.current = { user: { id: user.id } }

    const { status, data } = await applyDraft(payload(storedDraft()))
    expect(status).toBe(200)
    expect(data).toMatchObject({ onboardingCompleted: true, profileReused: false, mode: "PREVIEW" })

    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(after).toMatchObject({ hasCompletedOnboarding: true, primaryIntent: "BUSINESS" })
    const profiles = await prisma.businessProfile.findMany({ where: { userId: user.id } })
    expect(profiles).toHaveLength(1)
    expect(profiles[0]).toMatchObject({ id: data.profileId, businessName: "بوست ميديا", industry: "شركة تسويق", mainOffer: "إدارة صفحات السوشيال ميديا", targetCategories: ["restaurants"], targetGovernorates: ["giza"] })
    expect(await prisma.auditLog.count({ where: { entityId: user.id, action: "ONBOARDING_COMPLETED" } })).toBe(1)

    // The builder link carries every answer and opens past the questions.
    const url = new URL(data.builderUrl, "http://x")
    expect(url.pathname).toBe("/dashboard/campaigns/new")
    const prefill = parseCampaignPrefill(Object.fromEntries(url.searchParams))
    expect(prefill).toMatchObject({
      intent: "BUSINESS", mode: "PREVIEW", profileId: data.profileId, offer: "إدارة صفحات السوشيال ميديا",
      categoryKey: "restaurants", governorateKey: "giza", requirePhone: true, fromFunnel: true, startStep: 3, prefilled: true,
    })
    // The builder (fallback / edit path) keeps the visitor's own campaign size.
    expect(prefill.count).toBe(50)

    // The free preview starts right away: trial-sized, masked, and it remembers the intended size.
    expect(data.resultsUrl).toBe(`/dashboard/results/${data.trialJobId}`)
    const trial = await prisma.searchJob.findUniqueOrThrow({ where: { id: data.trialJobId } })
    expect(trial).toMatchObject({ mode: "PREVIEW", requestedCount: 10, businessProfileId: data.profileId, offerOverride: "إدارة صفحات السوشيال ميديا" })
    expect((trial.providerSnapshot as { funnel?: { targetCount?: number } }).funnel?.targetCount).toBe(50)

    // Re-applying (refresh / second tab) reuses the profile and the same preview, and keeps onboarding done.
    const again = await applyDraft(payload(storedDraft()))
    expect(again.data).toMatchObject({ profileId: data.profileId, profileReused: true, onboardingCompleted: false, trialJobId: data.trialJobId })
    expect(await prisma.searchJob.count({ where: { userId: user.id, mode: "PREVIEW" } })).toBe(1)
    expect(await prisma.businessProfile.count({ where: { userId: user.id } })).toBe(1)
    expect(await prisma.auditLog.count({ where: { entityId: user.id, action: "ONBOARDING_COMPLETED" } })).toBe(1)
  })

  it("Google sign-up (no password) must accept the terms once", async () => {
    const u = await prisma.user.create({ data: { email: "g@test.local", name: "Google User", role: "CLIENT", accountStatus: "ACTIVE", hasCompletedOnboarding: false } })
    session.current = { user: { id: u.id } }
    const first = await applyDraft(payload(storedDraft()))
    expect(first.status).toBe(400)
    expect(first.data.error.details).toMatchObject({ needsConsent: true })
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).hasCompletedOnboarding).toBe(false)
    expect(await prisma.businessProfile.count({ where: { userId: u.id } })).toBe(0)

    const ok = await applyDraft(payload(storedDraft(), true))
    expect(ok.status).toBe(200)
    expect(ok.data.onboardingCompleted).toBe(true)
    expect((await prisma.businessProfile.findFirstOrThrow({ where: { userId: u.id } })).businessName).toBe("بوست ميديا")
  })

  it("Google sign-up that ticked the terms on the sign-up form (gw_terms cookie) isn't asked again", async () => {
    const u = await prisma.user.create({ data: { email: "g2@test.local", name: "Google Two", role: "CLIENT", accountStatus: "ACTIVE", hasCompletedOnboarding: false } })
    session.current = { user: { id: u.id } }
    const { POST } = await import("@/app/api/funnel/apply-draft/route")
    const r = req("/api/funnel/apply-draft", payload(storedDraft()))
    r.cookies.set("gw_terms", "1")
    const res = await POST(r, ctx)
    expect(res.status).toBe(200)
    expect((await res.json()).onboardingCompleted).toBe(true)
    expect(await prisma.auditLog.findFirstOrThrow({ where: { entityId: u.id, action: "ONBOARDING_COMPLETED" } })).toMatchObject({ meta: expect.objectContaining({ termsAcceptedHere: true }) })
  })

  it("demo source: no automatic preview — the builder opens instead", async () => {
    const u = await prisma.user.create({ data: { email: "d@test.local", name: "Demo", passwordHash: "x", role: "CLIENT", accountStatus: "ACTIVE", hasCompletedOnboarding: false } })
    session.current = { user: { id: u.id } }
    const { data } = await applyDraft(payload(storedDraft()))
    expect(data).toMatchObject({ mode: "PREVIEW", resultsUrl: null, trialJobId: null, trialNotice: null })
    expect(await prisma.searchJob.count({ where: { userId: u.id } })).toBe(0)
  })

  it("keyword targets, city, account-name fallback and paid mode when credits exist", async () => {
    const u = await prisma.user.create({ data: { email: "c@test.local", name: "Credit User", passwordHash: "x", role: "CLIENT", accountStatus: "ACTIVE", hasCompletedOnboarding: false } })
    await grantCredits({ userId: u.id, amount: 100, type: "PURCHASE", idempotencyKey: `seed:${u.id}` })
    session.current = { user: { id: u.id } }
    const d = storedDraft({ businessName: null, categoryKey: null, keywords: "محلات إلكترونيات", governorateKey: "giza", cityKey: "6th-october", count: 150 })
    const { status, data } = await applyDraft(payload(d))
    expect(status).toBe(200)
    expect(data.mode).toBe("AI_PROSPECTING")
    const p = await prisma.businessProfile.findUniqueOrThrow({ where: { id: data.profileId } })
    expect(p).toMatchObject({ businessName: "Credit User", idealCustomers: "محلات إلكترونيات", targetCategories: [] })
    const prefill = parseCampaignPrefill(Object.fromEntries(new URL(data.builderUrl, "http://x").searchParams))
    expect(prefill).toMatchObject({ keywords: "محلات إلكترونيات", count: 150, mode: "AI_PROSPECTING", startStep: 3 })
    expect(p.targetCities).toEqual(["6th-october"])
    expect(prefill.cityKey).toBe("6th-october")
  })

  it("rejects drafts outside the taxonomy", async () => {
    const u = await prisma.user.create({ data: { email: "v@test.local", name: "V", passwordHash: "x", role: "CLIENT", accountStatus: "ACTIVE", hasCompletedOnboarding: false } })
    session.current = { user: { id: u.id } }
    expect((await applyDraft({ ...payload(storedDraft()), governorateKey: "atlantis" })).status).toBe(400)
    expect((await applyDraft({ ...payload(storedDraft()), categoryKey: "nope", keywords: null })).status).toBe(400)
    expect((await applyDraft({ ...payload(storedDraft()), offer: "x" })).status).toBe(400)
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).hasCompletedOnboarding).toBe(false)
    expect(await prisma.businessProfile.count({ where: { userId: u.id } })).toBe(0)
  })
})
