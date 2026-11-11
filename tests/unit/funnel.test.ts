import { describe, expect, it } from "vitest"
import { DRAFT_COUNTS, isDraftComplete, makeDraft, normalizeDraft, postSignupPath } from "@/lib/client/campaign-draft"
import { buildCampaignPreview } from "@/server/campaigns/preview-templates"
import { covers, recommendPackage } from "@/server/campaigns/recommend"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"
import { INDUSTRIES, PREVIEW } from "@/content/copy"

const base = { industry: null, offer: "تركيب كاميرات مراقبة", categoryKey: "restaurants", keywords: null, governorateKey: "giza", cityKey: null, source: "start" as const }

describe("campaign draft serialization (v1 with Phase 3 fields)", () => {
  it("round-trips every field through JSON", () => {
    const d = makeDraft({ ...base, seller: "شركة كاميرات", businessName: "عين أمان", count: 100, step: 3 })
    expect(normalizeDraft(JSON.parse(JSON.stringify(d)))).toEqual(d)
  })
  it("migrates older v1 drafts (no seller/businessName/count/step)", () => {
    const old = { v: 1, industry: null, offer: "x y z", categoryKey: "cafes", keywords: null, governorateKey: "cairo", cityKey: null, source: "home", updatedAt: new Date().toISOString() }
    expect(normalizeDraft(old)).toMatchObject({ seller: null, businessName: null, count: null, step: 0, source: "home" })
  })
  it("sanitizes hostile or broken values", () => {
    const d = normalizeDraft({ ...makeDraft(base), step: 99, count: 5000, offer: "  a   lot\n of   space ", source: "evil", businessName: 42 })!
    expect(d.step).toBe(4)
    expect(d.count).toBeNull()
    expect(d.offer).toBe("a lot of space")
    expect(d.source).toBe("home")
    expect(d.businessName).toBeNull()
    expect(normalizeDraft({ ...makeDraft(base), step: -3 })!.step).toBe(0)
    expect(normalizeDraft({ ...makeDraft(base), updatedAt: "not a date" })).toBeNull()
    expect(normalizeDraft("nope")).toBeNull()
  })
  it("is complete only with offer + target + governorate", () => {
    expect(isDraftComplete(makeDraft(base))).toBe(true)
    expect(isDraftComplete(makeDraft({ ...base, offer: "ab" }))).toBe(false)
    expect(isDraftComplete(makeDraft({ ...base, categoryKey: null }))).toBe(false)
    expect(isDraftComplete(makeDraft({ ...base, categoryKey: null, keywords: "محلات" }))).toBe(true)
    expect(isDraftComplete(makeDraft({ ...base, governorateKey: null }))).toBe(false)
    expect(isDraftComplete(null)).toBe(false)
  })
  it("offers sensible campaign sizes", () => {
    expect([...DRAFT_COUNTS]).toEqual([25, 50, 100, 150, 300])
  })
})

describe("post-signup routing", () => {
  it("resumes the draft, keeps funnel/individual callbacks, and never trusts external URLs", () => {
    expect(postSignupPath("/dashboard", true)).toBe("/start/continue")
    expect(postSignupPath("/dashboard", false)).toBe("/start")
    expect(postSignupPath("/start/continue", false)).toBe("/start/continue")
    expect(postSignupPath("/onboarding", true)).toBe("/onboarding")
    expect(postSignupPath("/dashboard/billing", true)).toBe("/start/continue")
    expect(postSignupPath("//evil.example/start", false)).toBe("/start")
    expect(postSignupPath("https://evil.example", false)).toBe("/start")
    expect(postSignupPath(null, false)).toBe("/start")
  })
})

describe("builder prefill from the funnel", () => {
  const id = "a".repeat(24)
  it("opens at «how» only with a profile and complete targeting", () => {
    expect(parseCampaignPrefill({ step: "how", from: "start", profile: id, category: "restaurants", gov: "giza" })).toMatchObject({ startStep: 3, fromFunnel: true })
    expect(parseCampaignPrefill({ step: "how", profile: id, category: "restaurants" }).startStep).toBe(0)
    expect(parseCampaignPrefill({ step: "how", category: "restaurants", gov: "giza" }).startStep).toBe(0)
    expect(parseCampaignPrefill({ category: "restaurants", gov: "giza", profile: id })).toMatchObject({ startStep: 0, fromFunnel: false })
  })
})

describe("illustrative campaign preview (templates)", () => {
  const all = (p: ReturnType<typeof buildCampaignPreview>) =>
    [p.targetLabel, p.areaLabel, ...p.rows.flatMap((r) => [r.label, r.area]), p.lead.company, p.lead.relevance, p.lead.opportunity, p.lead.opener].join(" ")

  it("labels every row as an example and uses real place names in the chosen area", () => {
    const p = buildCampaignPreview({ offer: "تركيب كاميرات مراقبة", categoryKey: "restaurants", keywords: null, governorateKey: "giza", cityKey: null })
    expect(p.rows).toHaveLength(4)
    for (const r of p.rows) {
      expect(r.label).toContain("مثال")
      expect(r.label).toContain("مطاعم")
      expect(r.area).toContain("الجيزة")
    }
    expect(p.lead.opener).toContain("تركيب كاميرات مراقبة")
    // Contact availability varies (honest: not every company has everything).
    expect(new Set(p.rows.map((r) => `${r.hasPhone}${r.hasWebsite}${r.hasAddress}`)).size).toBeGreaterThan(1)
  })
  it("never shows counts, phone numbers or other invented digits", () => {
    for (const i of INDUSTRIES) {
      const p = buildCampaignPreview({ offer: i.example.offer, categoryKey: i.example.targetCategoryKey, keywords: i.example.targetKeywords, governorateKey: i.example.governorateKey, cityKey: null })
      expect(all(p)).not.toMatch(/[0-9]{2,}|[٠-٩]{2,}/)
    }
    // «مثال 1» is the example label, not a count.
    expect(all(buildCampaignPreview({ offer: "صيانة", categoryKey: "hotels", keywords: null, governorateKey: "red-sea", cityKey: null })).replace(/مثال [0-9]+/g, "")).not.toMatch(/[0-9]/)
  })
  it("narrows to the city and falls back gracefully", () => {
    const p = buildCampaignPreview({ offer: "x", categoryKey: null, keywords: "محلات إلكترونيات", governorateKey: "giza", cityKey: "6th-october" })
    expect(p.areaLabel).toBe("6 أكتوبر، الجيزة")
    expect(p.targetLabel).toBe("محلات إلكترونيات")
    expect(buildCampaignPreview({ offer: "x", categoryKey: null, keywords: null, governorateKey: null, cityKey: null }).areaLabel).toBe("منطقتك")
  })
  it("the preview copy carries the mandatory example label", () => {
    expect(PREVIEW.exampleBadge).toBe("مثال توضيحي — مش نتايج حقيقية")
  })
})

describe("package recommendation", () => {
  const pk = [
    { key: "starter", name: "Starter", priceMinor: 14900, credits: 50, aiInsights: 50, deepResearch: 0 },
    { key: "growth", name: "Growth", priceMinor: 39900, credits: 150, aiInsights: 150, deepResearch: 15 },
    { key: "pro", name: "Pro", priceMinor: 89900, credits: 400, aiInsights: 400, deepResearch: 40 },
    { key: "cheap-off", name: "Off", priceMinor: 100, credits: 1000, aiInsights: 1000, deepResearch: 100, enabled: false },
  ]
  it("picks the cheapest enabled package that covers the campaign", () => {
    expect(recommendPackage(pk, { leads: 50, ai: 50, research: 0 })?.key).toBe("starter")
    expect(recommendPackage(pk, { leads: 51, ai: 0, research: 0 })?.key).toBe("growth")
    expect(recommendPackage(pk, { leads: 100, ai: 100, research: 10 })?.key).toBe("growth")
    expect(recommendPackage(pk, { leads: 300, ai: 300, research: 0 })?.key).toBe("pro")
  })
  it("returns null when nothing covers it (no fake fit)", () => {
    expect(recommendPackage(pk, { leads: 1000, ai: 1000, research: 0 })).toBeNull()
    expect(recommendPackage([], { leads: 1, ai: 0, research: 0 })).toBeNull()
  })
  it("breaks price ties by fewer credits and treats missing allowances as zero", () => {
    const tie = [
      { key: "a", name: "A", priceMinor: 100, credits: 200 },
      { key: "b", name: "B", priceMinor: 100, credits: 100 },
    ]
    expect(recommendPackage(tie, { leads: 50, ai: 0, research: 0 })?.key).toBe("b")
    expect(covers({ key: "x", name: "X", priceMinor: 1, credits: 100, aiInsights: null }, { leads: 10, ai: 1, research: 0 })).toBe(false)
  })
})
