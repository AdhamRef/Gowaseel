import { describe, expect, it } from "vitest"
import { readReturnTo, resumeUrl, sanitizeReturnTo, shortfall, type BuilderState } from "@/server/campaigns/resume"
import { recommendPackage } from "@/server/campaigns/recommend"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { AUTH, PAYMENT, PRICING } from "@/content/copy"

const state: BuilderState = {
  intent: "BUSINESS", mode: "AI_PROSPECTING", profileId: "b".repeat(24), offer: "إدارة صفحات السوشيال ميديا", categoryKey: "restaurants", keywords: null,
  governorateKey: "giza", cityKey: "6th-october", districtKey: null, count: 150, requirePhone: true, requireWebsite: true, research: 10, campaignName: "مطاعم أكتوبر",
}

describe("return-to-campaign contract", () => {
  it("round-trips the whole builder state into a review-step link", () => {
    const url = resumeUrl(state)
    expect(url.startsWith("/dashboard/campaigns/new?")).toBe(true)
    const p = parseCampaignPrefill(Object.fromEntries(new URL(url, "http://x").searchParams))
    expect(p).toMatchObject({
      intent: "BUSINESS", mode: "AI_PROSPECTING", profileId: state.profileId, offer: state.offer, categoryKey: "restaurants", governorateKey: "giza",
      cityKey: "6th-october", count: 150, requirePhone: true, requireWebsite: true, research: 10, campaignName: "مطاعم أكتوبر", fromOrder: true, startStep: 4,
    })
  })
  it("data-only campaigns resume without a profile; incomplete targeting starts from the top", () => {
    const basic = parseCampaignPrefill(Object.fromEntries(new URL(resumeUrl({ ...state, mode: "BASIC", profileId: null, offer: null }), "http://x").searchParams))
    expect(basic).toMatchObject({ mode: "BASIC", startStep: 4 })
    const partial = parseCampaignPrefill(Object.fromEntries(new URL(resumeUrl({ ...state, governorateKey: null, cityKey: null }), "http://x").searchParams))
    expect(partial.startStep).toBe(0)
  })
  it("accepts only internal builder links", () => {
    const ok = sanitizeReturnTo({ path: resumeUrl(state), label: "  مطاعم   في <b>الجيزة</b> " })
    expect(ok?.label).toBe("مطاعم في bالجيزة/b")
    expect(ok?.path).toBe(resumeUrl(state))
    for (const path of [
      "https://evil.example/dashboard/campaigns/new",
      "//evil.example/dashboard/campaigns/new",
      "/dashboard/campaigns/new/../../admin",
      "/dashboard/credits",
      "/dashboard/campaigns/newx?a=1",
      "javascript:alert(1)",
      "/dashboard/campaigns/new?a=1 b",
      "/dashboard/campaigns/new?\\evil",
      `/dashboard/campaigns/new?q=${"x".repeat(1600)}`,
    ]) {
      expect(sanitizeReturnTo({ path, label: "مطاعم" }), path).toBeNull()
    }
    // A free preview's own results page (to unlock it after approval) — and nothing else under /dashboard/results.
    expect(sanitizeReturnTo({ path: "/dashboard/results/6adaadc101a0a2485384ddaf", label: "مطاعم" })?.path).toBe("/dashboard/results/6adaadc101a0a2485384ddaf")
    for (const path of ["/dashboard/results/abc", "/dashboard/results/6adaadc101a0a2485384ddaf/../../admin", "//evil.example/dashboard/results/6adaadc101a0a2485384ddaf"]) {
      expect(sanitizeReturnTo({ path, label: "مطاعم" }), path).toBeNull()
    }
    expect(sanitizeReturnTo({ path: resumeUrl(state), label: "x" })).toBeNull()
    expect(sanitizeReturnTo(null)).toBeNull()
    expect(readReturnTo({ name: "Starter", returnTo: { path: resumeUrl(state), label: "مطاعم في الجيزة" } })?.label).toBe("مطاعم في الجيزة")
    expect(readReturnTo({ name: "Starter" })).toBeNull()
  })
})

describe("insufficient balance → recommended package", () => {
  // Same values as the seeded catalog (server/seed/catalog.ts).
  const catalog = [
    { key: "starter", name: "Starter", priceMinor: 29900, credits: 50, aiInsights: 50, deepResearch: 0 },
    { key: "growth", name: "Growth", priceMinor: 59900, credits: 150, aiInsights: 150, deepResearch: 10 },
    { key: "pro", name: "Pro", priceMinor: 99900, credits: 300, aiInsights: 300, deepResearch: 30 },
  ]
  it("computes the exact, never-negative shortfall", () => {
    expect(shortfall({ leads: 150, ai: 150, research: 10 }, { leads: 40, ai: 200, research: 0 })).toEqual({ leads: 110, ai: 0, research: 10 })
    expect(shortfall({ leads: 10, ai: 0, research: 0 }, { leads: 50, ai: 0, research: 0 })).toEqual({ leads: 0, ai: 0, research: 0 })
  })
  it("matches the plan's examples", () => {
    expect(recommendPackage(catalog, { leads: 50, ai: 50, research: 0 })?.key).toBe("starter")
    expect(recommendPackage(catalog, { leads: 150, ai: 150, research: 10 })?.key).toBe("growth")
    expect(recommendPackage(catalog, { leads: 110, ai: 0, research: 10 })?.key).toBe("growth")
    expect(recommendPackage(catalog, { leads: 10, ai: 0, research: 11 })?.key).toBe("pro")
    expect(recommendPackage(catalog, { leads: 301, ai: 0, research: 0 })).toBeNull()
  })
})

describe("payment & pricing copy stays honest", () => {
  const all = JSON.stringify({ PAYMENT, PRICING, AUTH }, (_k, v) => (typeof v === "function" ? v("X", 1, 1, true) : v))
  it("never promises approval times, confirmation before review, or popularity we can't prove", () => {
    expect(all).not.toMatch(/خلال \d|في خلال|فوري(?!ة)|مضمون|الأكثر اختيار|الأكثر مبيع|عرض لفترة/)
    expect(PAYMENT.status.PENDING_REVIEW.body).toContain("هنراجع")
    expect(PAYMENT.noApprovalTime).toContain("مش بنقدر نحدد ميعاد")
  })
  it("approval notification text reflects the campaign", () => {
    expect(PAYMENT.approvedNotification("مطاعم في الجيزة")).toBe("باقتك اتفعلت — كمّل حملة مطاعم في الجيزة")
    expect(PAYMENT.approvedBody(150, 150, 10, true)).toContain("150 عميل، ومعاهم 150 رسالة أولى، و10 قراية موقع عميل")
    expect(PAYMENT.approvedBody(150, 0, 0, false)).not.toMatch(/كريدت|شركة/)
    expect(PAYMENT.approvedBody(50, 0, 0, false)).not.toContain("تحليل")
  })
})
