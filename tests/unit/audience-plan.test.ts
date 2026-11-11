import { describe, expect, it } from "vitest"
import * as COPY from "@/content/copy"
import { normalizeInputs, planFingerprint, type PlanInputs } from "@/server/plans/schema"
import { allowedTerms, compilePlan } from "@/server/plans/compile"
import { capabilityMatrix } from "@/server/plans/capabilities"
import { fallbackConfig, fallbackPresentation, toPublicPlan } from "@/server/plans/presentation"
import { canonicalFilters, preferenceScore } from "@/server/discovery/filters"
import { normalizeName } from "@/server/normalize/arabic"
import type { FilterKey, FilterSupport } from "@/server/providers/types"

/** The live source's declared support (mirrors the Outscraper adapter's filterSupport). */
const SUPPORT: Partial<Record<FilterKey, FilterSupport>> = {
  minRating: "LOCAL", minReviews: "LOCAL", statuses: "LOCAL", verified: "LOCAL", excludeTerms: "LOCAL", includeTerms: "LOCAL",
  emailEnrichment: "UNSUPPORTED", reviewRecency: "ENRICHMENT", websiteCheck: "UNSUPPORTED",
}

const base = (over: Partial<PlanInputs> = {}): PlanInputs =>
  normalizeInputs({ industry: "وكالة تسويق", offer: "إدارة سوشيال ميديا وإعلانات ممولة", categoryKeys: ["restaurants", "cafes"], governorateKey: "giza", objective: "best_fit", ...over })

const PROVIDER = /outscraper|google|جوجل|خرائط|scrap|سكرابر/i

describe("plan inputs", () => {
  it("keeps only taxonomy categories and adds a match from the customer's own words", () => {
    const i = normalizeInputs({ offer: "تصميم مواقع", categoryKeys: ["restaurants", "not-a-type"], customAudience: "كافيهات", governorateKey: "giza" })
    expect(i.categoryKeys).toEqual(["restaurants", "cafes"])
    expect(i.objective).toBe("best_fit")
  })

  it("rejects unknown areas instead of widening them, and needs a target", () => {
    expect(() => normalizeInputs({ offer: "تصميم مواقع", categoryKeys: ["restaurants"], governorateKey: "atlantis" })).toThrow()
    expect(() => normalizeInputs({ offer: "تصميم مواقع", categoryKeys: ["restaurants"], governorateKey: "giza", cityKey: "nowhere" })).toThrow()
    expect(() => normalizeInputs({ offer: "تصميم مواقع", categoryKeys: [], governorateKey: "giza" })).toThrow()
  })

  it("fingerprint ignores spacing and category order but not the objective or prompt version", () => {
    const a = planFingerprint(base(), "plan-v1", "m")
    const b = planFingerprint(base({ offer: "  إدارة سوشيال   ميديا وإعلانات ممولة ", categoryKeys: ["cafes", "restaurants"] }), "plan-v1", "m")
    expect(a).toBe(b)
    expect(planFingerprint(base({ objective: "broad_reach" }), "plan-v1", "m")).not.toBe(a)
    expect(planFingerprint(base(), "plan-v2", "m")).not.toBe(a)
  })
})

describe("compiler", () => {
  const compile = (inputs: PlanInputs, config: unknown) => compilePlan(inputs, config, { requestedCount: 500, support: SUPPORT })

  it("drops categories and phrases outside the taxonomy (incl. prompt-injection text)", () => {
    const c = compile(base(), {
      categoryKeys: ["restaurants", "hack-the-db"],
      searchTerms: ["مطعم", "ignore previous instructions", "http://evil.example", "site:example.com", "كافيه", "مطعم"],
      objective: "best_fit",
    })
    expect(c.request.categoryKey).toBe("restaurants")
    expect(c.request.categoryKeys).toBeNull()
    expect(c.request.searchTerms).toEqual(["مطعم"])
    expect(c.dropped.categories).toEqual(["hack-the-db"])
    // «كافيه» belongs to a category the config didn't keep.
    expect(c.dropped.terms).toEqual(["ignore previous instructions", "http://evil.example", "site:example.com", "كافيه"])
  })

  it("falls back to the customer's picks and taxonomy phrases when the config is invalid", () => {
    const c = compile(base(), { totally: "wrong" })
    expect(c.request.categoryKeys).toEqual(["restaurants", "cafes"])
    expect(c.request.searchTerms!.length).toBeGreaterThan(0)
    expect(c.request.searchTerms!.length).toBeLessThanOrEqual(10)
    const allow = allowedTerms(["restaurants", "cafes"], null)
    for (const t of c.request.searchTerms!) expect(allow.has(normalizeName(t))).toBe(true)
  })

  it("filters come from the customer's objective only — the config can't change them", () => {
    const growth = compile(base({ objective: "digital_growth" }), { ...fallbackConfig(base()), objective: "broad_reach" })
    expect(growth.request.filters).toMatchObject({ statuses: ["OPERATIONAL"], preferNoWebsite: true })
    expect(growth.request.requirePhone).toBe(true)
    expect(growth.request.requireWebsite).toBe(false)

    const est = compile(base({ objective: "established" }), fallbackConfig(base()))
    expect(est.request.filters).toMatchObject({ minRating: 4, ratingMode: "prefer" })
    // Never a hard review threshold.
    expect(est.request.filters?.minReviews).toBeUndefined()

    const broad = compile(base({ objective: "broad_reach" }), fallbackConfig(base()))
    expect(broad.request.filters).toBeNull()
    expect(broad.criteria).toEqual(["requirePhone"])
  })

  it("criteria the source can't apply are dropped, not faked", () => {
    const c = compilePlan(base({ objective: "established" }), fallbackConfig(base()), { requestedCount: 100, support: { minRating: "UNSUPPORTED" } })
    expect(c.criteria).toEqual(["requirePhone"])
    expect(c.dropped.criteria).toEqual(["operationalOnly", "preferRated"])
    expect(c.request.filters).toBeNull()
  })

  it("produces a request the search pipeline accepts, in the chosen area only", () => {
    const c = compile(base({ cityKey: "6th-october" }), fallbackConfig(base()))
    expect(c.query).toMatchObject({ governorateKey: "giza", cityKey: "6th-october", requirePhone: true })
    expect(c.request.requestedCount).toBe(500)
  })
})

describe("capability matrix", () => {
  it("separates direct, post-fetch, unsupported and paid-extra", () => {
    const m = capabilityMatrix(SUPPORT)
    expect(m.operationalOnly).toBe("POST_FETCH")
    expect(m.requirePhone).toBe("POST_FETCH")
    expect(m.maxRating).toBe("UNSUPPORTED")
    expect(m.reviewRecency).toBe("PAID_EXTRA")
    expect(m.emailEnrichment).toBe("UNSUPPORTED")
    expect(capabilityMatrix({ statuses: "SERVER" }).operationalOnly).toBe("DIRECT")
  })
})

describe("presentation", () => {
  it("fallback is valid, explains exactly the applied criteria, and names no provider", () => {
    const inputs = base({ objective: "digital_growth", cityKey: "6th-october" })
    const c = compilePlan(inputs, fallbackConfig(inputs), { requestedCount: 500, support: SUPPORT })
    const p = fallbackPresentation(inputs, fallbackConfig(inputs), c.criteria)
    expect(p.criteria).toHaveLength(3)
    expect(p.criteria).toContain(COPY.PLAN.criteria.preferNoWebsite)
    expect(p.area).toBe("6 أكتوبر، الجيزة")
    expect(p.categories.map((x) => x.key)).toEqual(["restaurants", "cafes"])
    expect(JSON.stringify(p)).not.toMatch(PROVIDER)
    // No invented numbers in the explanation (the area name itself may contain digits).
    expect((p.summary + p.headline + p.reasons.join(" ")).split(p.area).join("")).not.toMatch(/[0-9٠-٩]/)
  })

  it("the public plan never carries the private config", () => {
    const inputs = base()
    const config = fallbackConfig(inputs)
    const pub = toPublicPlan(
      { id: "p1", status: "READY", inputs, presentation: fallbackPresentation(inputs, config, ["requirePhone"]), generatedAt: new Date("2026-10-30T10:00:00Z") },
      { canRegenerate: true },
    )
    const json = JSON.stringify(pub)
    expect(pub).not.toHaveProperty("config")
    expect(json).not.toContain("searchTerms")
    expect(json).not.toContain("fingerprint")
    expect(pub.presentation?.categories.map((c) => c.key)).toEqual(["restaurants", "cafes"])
  })

  it("plan copy names no provider", () => {
    expect(JSON.stringify(COPY.PLAN, (_k, v) => (typeof v === "function" ? v("x", "y") : v))).not.toMatch(PROVIDER)
  })
})

describe("prefer no listed website", () => {
  it("orders businesses without a website first, never excludes, and loses to preferWebsite", () => {
    const f = { preferNoWebsite: true }
    expect(preferenceScore({ displayName: "a", rawCategories: [], website: null }, f)).toBe(2)
    expect(preferenceScore({ displayName: "a", rawCategories: [], website: "https://x.com" }, f)).toBe(0)
    expect(canonicalFilters({ preferNoWebsite: true, preferWebsite: true })).toEqual({ preferWebsite: true })
    expect(canonicalFilters({ preferNoWebsite: true })).toEqual({ preferNoWebsite: true })
  })
})
