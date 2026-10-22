import { describe, expect, it } from "vitest"
import { campaignStage, deriveDashboardState, type StateCampaign, type StateInput } from "@/server/dashboard/state"
import { NEARBY, repeatSuggestions, type PastCampaign } from "@/server/dashboard/repeat"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { DASHBOARD, EMPTY } from "@/content/copy"
import { demoCampaignsArePaid, resetEnvCache } from "@/server/env"

const NOW = new Date("2026-10-22T12:00:00Z")
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86400_000)
const PACKAGES = [
  { key: "starter", name: "Starter", priceMinor: 29900, credits: 50, aiInsights: 50, deepResearch: 0 },
  { key: "growth", name: "Growth", priceMinor: 59900, credits: 150, aiInsights: 150, deepResearch: 10 },
]

const campaign = (o: Partial<StateCampaign> = {}): StateCampaign => ({
  id: "j1", label: "مطاعم في الجيزة", status: "COMPLETED", mode: "PAID", ai: true, requestedCount: 50, fulfilledCount: 42, duplicateCount: 3,
  aiStatus: "COMPLETED", createdAt: daysAgo(2), finishedAt: daysAgo(2), repeatHref: "/dashboard/campaigns/new?x=1", ...o,
})

const input = (o: Partial<StateInput> = {}): StateInput => ({
  now: NOW,
  wallet: { available: 0, ai: 0, research: 0, trialRemaining: 10 },
  creditsPerRecord: 1,
  openOrder: null,
  resume: null,
  campaigns: [],
  latestStats: null,
  packages: PACKAGES,
  newCampaignHref: "/dashboard/campaigns/new",
  ...o,
})

/** Fixtures for the five plan states (+ resume/running), each with ONE primary action. */
describe("dashboard state machine", () => {
  it("new user → «جهّز أول حملة» (free preview mentioned when available)", () => {
    expect(deriveDashboardState(input())).toEqual({ kind: "newUser", trialRemaining: 10, href: "/dashboard/campaigns/new" })
    expect(deriveDashboardState(input({ wallet: { available: 0, ai: 0, research: 0, trialRemaining: 0 } })).kind).toBe("newUser")
  })
  it("pending payment → order status card (wins over everything but an approved resume)", () => {
    const order = { id: "o1", reference: "GW-ABC", status: "PENDING_REVIEW" }
    expect(deriveDashboardState(input({ openOrder: order, campaigns: [campaign({ status: "RUNNING" })] }))).toEqual({ kind: "pendingPayment", order })
    expect(deriveDashboardState(input({ openOrder: order, resume: { label: "x", path: "/dashboard/campaigns/new" } })).kind).toBe("resume")
  })
  it("credits available → «رصيدك جاهز» with what the balance covers", () => {
    expect(deriveDashboardState(input({ wallet: { available: 120, ai: 40, research: 0, trialRemaining: 0 } }))).toEqual({ kind: "creditsReady", companies: 120, withAi: 40 })
    expect(deriveDashboardState(input({ wallet: { available: 120, ai: 0, research: 0, trialRemaining: 0 }, creditsPerRecord: 2 }))).toMatchObject({ companies: 60, withAi: 0 })
  })
  it("completed campaign → results summary with real stats", () => {
    const s = deriveDashboardState(input({ campaigns: [campaign()], latestStats: { withPhone: 30, saved: 4, aiReady: 40 } }))
    expect(s).toMatchObject({ kind: "completed", stats: { delivered: 42, withPhone: 30, saved: 4, aiReady: 40 } })
    // Old or empty campaigns don't count as "just completed".
    expect(deriveDashboardState(input({ campaigns: [campaign({ finishedAt: daysAgo(30) })], latestStats: { withPhone: 1, saved: 0, aiReady: 0 }, wallet: { available: 500, ai: 500, research: 0, trialRemaining: 0 } })).kind).toBe("creditsReady")
    expect(deriveDashboardState(input({ campaigns: [campaign({ fulfilledCount: 0 })], latestStats: { withPhone: 0, saved: 0, aiReady: 0 }, wallet: { available: 500, ai: 500, research: 0, trialRemaining: 0 } })).kind).toBe("creditsReady")
  })
  it("insufficient credits → exact requirement from the last campaign + covering package", () => {
    const s = deriveDashboardState(input({ campaigns: [campaign({ finishedAt: daysAgo(20) })], wallet: { available: 10, ai: 5, research: 0, trialRemaining: 0 } }))
    expect(s).toMatchObject({ kind: "insufficient", need: { leads: 50, ai: 50, research: 0 }, gap: { leads: 40, ai: 45, research: 0 }, recommended: { key: "starter" } })
    // Nothing covers it → no fake recommendation.
    const big = deriveDashboardState(input({ campaigns: [campaign({ requestedCount: 500, finishedAt: daysAgo(20) })], wallet: { available: 0, ai: 0, research: 0, trialRemaining: 0 } }))
    expect(big).toMatchObject({ kind: "insufficient", recommended: null })
    // Only previews so far and trial left → still invited to try, not sold to.
    const preview = deriveDashboardState(input({ campaigns: [campaign({ mode: "PREVIEW", requestedCount: 5, finishedAt: daysAgo(20) })], wallet: { available: 0, ai: 0, research: 0, trialRemaining: 5 } }))
    expect(preview.kind).toBe("newUser")
  })
  it("running campaign → real stage (queued / collecting / AI)", () => {
    expect(deriveDashboardState(input({ campaigns: [campaign({ status: "RUNNING" })] }))).toMatchObject({ kind: "running", stage: "collecting" })
    expect(deriveDashboardState(input({ campaigns: [campaign({ status: "QUEUED" })] }))).toMatchObject({ kind: "running", stage: "queued" })
    expect(deriveDashboardState(input({ campaigns: [campaign({ status: "COMPLETED", aiStatus: "RUNNING" })] }))).toMatchObject({ kind: "running", stage: "ai" })
  })
  it("only the insufficient state carries an upgrade prompt", () => {
    const upsell = /باقة|اشحن|اشتري/
    const S = DASHBOARD.states
    for (const k of ["newUser", "creditsReady", "completed", "running"] as const) {
      const text = JSON.stringify(S[k], (_k, v) => (typeof v === "function" ? v("س", "ص", "ع") : v))
      expect(text, k).not.toMatch(upsell)
    }
    expect(S.insufficient.cta).toMatch(/الباقة/)
  })
})

describe("campaign stages are real", () => {
  it("maps job + AI status, never a percentage", () => {
    expect(campaignStage({ status: "QUEUED", ai: true, aiStatus: null })).toBe("queued")
    expect(campaignStage({ status: "RUNNING", ai: false, aiStatus: null })).toBe("collecting")
    expect(campaignStage({ status: "PARTIAL", ai: true, aiStatus: "PENDING" })).toBe("ai")
    expect(campaignStage({ status: "COMPLETED", ai: true, aiStatus: "COMPLETED" })).toBe("done")
    expect(campaignStage({ status: "FAILED", ai: false, aiStatus: null })).toBe("done")
    expect(Object.values(DASHBOARD.stages).join(" ")).not.toMatch(/%|٪/)
  })
})

describe("repeat-campaign suggestions", () => {
  const PROFILE = "c".repeat(24)
  const past = (o: Partial<PastCampaign> = {}): PastCampaign => ({
    intent: "BUSINESS", productMode: "AI_PROSPECTING", categoryKey: "restaurants", keywords: null, governorateKey: "cairo",
    requestedCount: 50, fulfilledCount: 40, requirePhone: true, profileId: PROFILE, offer: "إدارة صفحات السوشيال ميديا", ...o,
  })

  it("none without real campaigns", () => {
    expect(repeatSuggestions([], [])).toEqual([])
    expect(repeatSuggestions([past({ fulfilledCount: 0 })], [])).toEqual([])
    expect(repeatSuggestions([past({ intent: "INDIVIDUAL" })], [])).toEqual([])
  })
  it("same offer in a nearby area (spec example: restaurants Cairo → Giza), prefilled builder link", () => {
    const [s] = repeatSuggestions([past()], [])
    expect(s).toMatchObject({ kind: "newArea", targetLabel: "مطاعم", fromAreaLabel: "القاهرة", areaLabel: "الجيزة" })
    const p = parseCampaignPrefill(Object.fromEntries(new URL(s.href, "http://x").searchParams))
    expect(p).toMatchObject({ categoryKey: "restaurants", governorateKey: "giza", offer: "إدارة صفحات السوشيال ميديا", profileId: PROFILE, mode: "AI_PROSPECTING", count: 50, startStep: 3 })
    expect(DASHBOARD.repeat.sameOfferNewArea(s.targetLabel, s.fromAreaLabel!, s.areaLabel)).toBe("جرّبت مطاعم في القاهرة؟ ممكن تبدأ حملة لنفس الخدمة في الجيزة.")
  })
  it("never repeats a combination already run, and new targets come only from the customer's own profile", () => {
    const s = repeatSuggestions([past(), past({ governorateKey: "giza" })], [{ id: PROFILE, targetCategories: ["restaurants", "cafes", "not-a-category"] }])
    const combos = s.map((x) => `${x.targetLabel}@${x.areaLabel}`)
    expect(combos).not.toContain("مطاعم@القاهرة")
    expect(combos).not.toContain("مطاعم@الجيزة")
    expect(s.some((x) => x.kind === "newTarget" && x.targetLabel === "كافيهات")).toBe(true)
    expect(s.every((x) => x.targetLabel === "مطاعم" || x.targetLabel === "كافيهات")).toBe(true)
    expect(s.length).toBeLessThanOrEqual(3)
    expect(new Set(combos).size).toBe(combos.length)
  })
  it("keyword campaigns repeat with the same keywords", () => {
    const [s] = repeatSuggestions([past({ categoryKey: null, keywords: "محلات إلكترونيات", governorateKey: "alexandria" })], [])
    expect(s.targetLabel).toBe("محلات إلكترونيات")
    expect(s.areaLabel).toBe("البحيرة")
    expect(new URL(s.href, "http://x").searchParams.get("keywords")).toBe("محلات إلكترونيات")
  })
  it("nearby map only points at real governorates", async () => {
    const { getGovernorate } = await import("@/server/taxonomy/geo")
    for (const [g, list] of Object.entries(NEARBY)) {
      expect(getGovernorate(g), g).toBeTruthy()
      for (const n of list) expect(getGovernorate(n), n).toBeTruthy()
    }
  })
})

describe("empty states always give a next step", () => {
  it("every actionable empty state has body copy", () => {
    for (const [k, v] of Object.entries(EMPTY)) expect((v as { body: string }).body.length, k).toBeGreaterThan(10)
    for (const k of ["campaigns", "results", "resultsFiltered", "prospects", "lists", "orders"] as const) expect((EMPTY[k] as { cta?: string }).cta, k).toBeTruthy()
  })
})

describe("demo campaigns on the dashboard (staging switch)", () => {
  it("count as paid only outside production with DEMO_PROVIDER_CHARGES_CREDITS=true", () => {
    const saved = { NODE_ENV: process.env.NODE_ENV, flag: process.env.DEMO_PROVIDER_CHARGES_CREDITS }
    const set = (nodeEnv: string, flag: string | undefined) => {
      Object.assign(process.env, { NODE_ENV: nodeEnv })
      if (flag === undefined) delete process.env.DEMO_PROVIDER_CHARGES_CREDITS
      else process.env.DEMO_PROVIDER_CHARGES_CREDITS = flag
      resetEnvCache()
    }
    try {
      set("test", "true")
      expect(demoCampaignsArePaid()).toBe(true)
      set("test", undefined)
      expect(demoCampaignsArePaid()).toBe(false)
      set("production", "true")
      expect(demoCampaignsArePaid()).toBe(false)
    } finally {
      set(saved.NODE_ENV ?? "test", saved.flag)
    }
  })
})
