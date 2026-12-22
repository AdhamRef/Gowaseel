import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { BUILDER_STEPS, builderStartStep, creditsToClients, needsOffer, offerReady, previewModeVisible, shouldCreateQuickProfile, stepReadiness, type ReadinessInput } from "@/components/dashboard-app/campaign-steps"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"

const base: ReadinessInput = { intent: "BUSINESS", mode: "AI_PROSPECTING", hasType: true, hasGovernorate: true, hasProfile: false, offer: "", quickName: "", quickOffer: "" }
const PROFILE = "a".repeat(24)

describe("WP5 campaign builder: who + where first", () => {
  it("has 3 Arabic steps, target first", () => {
    expect(BUILDER_STEPS.map((s) => s.key)).toEqual(["target", "how", "review"])
    for (const s of BUILDER_STEPS) expect(s.title).toMatch(/[\u0600-\u06FF]/)
  })

  it("maps the prefill's legacy steps onto the 3-step builder", () => {
    expect(builderStartStep({ startStep: 0, prefilled: false })).toBe(0)
    expect(builderStartStep({ startStep: 0, prefilled: true })).toBe(1)
    expect(builderStartStep({ startStep: 3, prefilled: true })).toBe(1)
    expect(builderStartStep({ startStep: 4, prefilled: true })).toBe(2)
  })

  it("the home prompt opens on «how» when it resolves type + area, else on «who/where»", () => {
    expect(builderStartStep(parseCampaignPrefill({ q: "مطاعم في الجيزة" }))).toBe(1)
    expect(builderStartStep(parseCampaignPrefill({}))).toBe(0)
    expect(builderStartStep(parseCampaignPrefill({ step: "review", profile: PROFILE, category: "restaurants", gov: "giza" }))).toBe(2)
  })

  it("the target step needs only type + governorate — never a business profile", () => {
    expect(stepReadiness(base)[0]).toBe(true)
    expect(stepReadiness({ ...base, hasGovernorate: false })[0]).toBe(false)
    expect(stepReadiness({ ...base, hasType: false })[0]).toBe(false)
  })

  it("the offer is only needed for AI messages", () => {
    expect(needsOffer("BUSINESS", "AI_PROSPECTING")).toBe(true)
    expect(needsOffer("BUSINESS", "BASIC")).toBe(false)
    expect(needsOffer("BUSINESS", "PREVIEW")).toBe(false)
    expect(needsOffer("INDIVIDUAL", "AI_PROSPECTING")).toBe(false)
    expect(offerReady({ ...base, mode: "BASIC" })).toBe(true)
    expect(offerReady(base)).toBe(false)
    expect(offerReady({ ...base, quickName: "عين أمان", quickOffer: "كاميرات مراقبة" })).toBe(true)
    expect(offerReady({ ...base, hasProfile: true, offer: "كاميرات" })).toBe(true)
    expect(stepReadiness(base)).toEqual([true, false, true])
  })

  it("creates the quick profile only at launch, only for AI without a saved profile", () => {
    expect(shouldCreateQuickProfile(base)).toBe(true)
    expect(shouldCreateQuickProfile({ ...base, hasProfile: true })).toBe(false)
    expect(shouldCreateQuickProfile({ ...base, mode: "BASIC" })).toBe(false)
  })

  it("shows clients, not credits, and hides the preview when the trial is off", () => {
    expect(creditsToClients(300, 1)).toBe(300)
    expect(creditsToClients(301, 2)).toBe(150)
    expect(creditsToClients(-5, 1)).toBe(0)
    expect(previewModeVisible(false)).toBe(false)
    expect(previewModeVisible(true)).toBe(true)
  })

  it("the builder UI has no English labels or banned vocabulary", () => {
    const src = readFileSync(join(process.cwd(), "components/dashboard-app/campaign-builder.tsx"), "utf8")
    for (const banned of ["AI Prospecting", "كريدت", "شركة مؤهلة", "بيانات فقط", "معاينة مجانية"]) expect(src).not.toContain(banned)
    // The profile is never created on the first step.
    expect(src).not.toMatch(/step === 0\) \{\s*setBusy/)
  })
})
