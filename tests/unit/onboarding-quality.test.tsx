import { describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { canonicalFilters, leadFiltersSchema, unsupportedFilters, usedFilterKeys } from "@/server/discovery/filters"
import { relaxationSuggestions } from "@/server/validation/relax"
import { decideLead, type LeadControls } from "@/server/validation/assess"
import { MIN_SAMPLE, rate, summarizeReviews, wilson } from "@/server/quality/calibration"
import { QUALITY_I18N } from "@/content/copy/quality"
import { LEAD_FILTERS_I18N } from "@/content/copy/lead-filters"
import { QualitySection } from "@/components/dashboard-app/lead-quality"
import { ContactRequirements, LeadFilters } from "@/components/dashboard-app/lead-filters"
import type { ResultQuality } from "@/components/dashboard-app/shared"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }))

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, " ")

describe("onboarding validation (lead filters schema)", () => {
  it("accepts the status, evidence and research-depth options and rejects unknown keys", () => {
    expect(leadFiltersSchema.parse({ excludeUnknownStatus: true, includeTemporarilyClosed: false, minActivity: "medium", checkReviewRecency: true, checkWebsites: true })).toBeTruthy()
    expect(() => leadFiltersSchema.parse({ checkPhones: true })).toThrow()
    expect(() => leadFiltersSchema.parse({ minActivity: "certain" })).toThrow()
    expect(() => leadFiltersSchema.parse({ minRating: 7 })).toThrow()
  })

  it("canonicalizes defaults away and maps options to the capabilities they need", () => {
    expect(canonicalFilters({ minActivity: "any", checkWebsites: false })).toBeNull()
    expect(usedFilterKeys({ excludeUnknownStatus: true, checkReviewRecency: true, checkWebsites: true })).toEqual(["statuses", "reviewRecency", "websiteCheck"])
  })

  it("a separate-request check is honoured only where the capability says ENRICHMENT", () => {
    const f = { checkReviewRecency: true, checkWebsites: true, minRating: 4 }
    expect(unsupportedFilters(f, { minRating: "LOCAL", reviewRecency: "ENRICHMENT", websiteCheck: "UNSUPPORTED" })).toEqual(["websiteCheck"])
    expect(unsupportedFilters(f, {})).toEqual(["minRating", "reviewRecency", "websiteCheck"])
  })

  it("'operational only' excludes an unknown status, as a reported, explicit choice", () => {
    const c: LeadControls = { includeTemporarilyClosed: false, excludeUnknownStatus: true, minActivity: "any", minMatchScore: 0, minContactabilityScore: 0, lowMatchThreshold: 50 }
    const a = { activity: { state: "uncertain" as const, reasons: [], evidence: [] }, match: { score: 100, reasons: [], parts: { category: 40, location: 40, keywords: 20 } }, contact: { score: 35, reasons: [], channels: {} as never } }
    expect(decideLead({ status: "unknown", ...a }, c).exclude).toBe("STATUS_UNKNOWN_EXCLUDED")
    expect(decideLead({ status: "unknown", ...a }, { ...c, excludeUnknownStatus: false }).exclude).toBeNull()
  })
})

describe("never silently relax hard filters", () => {
  const q = { intent: "BUSINESS", categoryKey: "restaurants", keywords: null, keywordsNormalized: null, governorateKey: "cairo", cityKey: null, districtKey: null, requirePhone: true, requireWebsite: false, filters: { minRating: 4.5, minActivity: "high", excludeTerms: ["كافيه"] } }
  const job = (over: Record<string, unknown> = {}) => ({
    status: "PARTIAL", errorCode: "FILTERS_TOO_STRICT", requestedCount: 50, fulfilledCount: 12, isDemo: false, filters: q,
    providerMetrics: { rejections: { "FILTER:RATING_BELOW_MIN": 30, "UNQUALIFIED:PHONE_REQUIRED": 4, "FILTER:REVIEWS_BELOW_MIN": 9 }, exclusions: { ACTIVITY_BELOW_MIN: 11 } },
    ...over,
  }) as never

  it("proposes one change per active condition, ranked by impact, for the missing count", () => {
    const s = relaxationSuggestions(job())
    // minReviews is not active in this campaign: never suggested.
    expect(s.map((x) => x.key)).toEqual(["minRating", "minActivity", "requirePhone"])
    expect(s[0].request).toMatchObject({ requestedCount: 38, requirePhone: true, filters: { minActivity: "high", excludeTerms: ["كافيه"] } })
    expect((s[0].request.filters as Record<string, unknown>).minRating).toBeUndefined()
    expect(s[1].request.filters).toMatchObject({ minActivity: "medium", minRating: 4.5 })
    expect(s[2].request).toMatchObject({ requirePhone: false, filters: { minRating: 4.5 } })
  })

  it("nothing to propose when the campaign is complete, failed for another reason, or demo", () => {
    expect(relaxationSuggestions(job({ fulfilledCount: 50 }))).toEqual([])
    expect(relaxationSuggestions(job({ errorCode: "PROVIDER_ERROR" }))).toEqual([])
    expect(relaxationSuggestions(job({ isDemo: true }))).toEqual([])
  })
})

describe("Arabic / English copy", () => {
  const keysOf = (o: unknown, p = ""): string[] =>
    o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keysOf(v, `${p}.${k}`)) : [p]
  const valuesOf = (o: unknown): string[] => (o && typeof o === "object" ? Object.values(o).flatMap(valuesOf) : typeof o === "string" ? [o] : [])

  it("both dictionaries have identical keys and no empty strings", () => {
    for (const d of [QUALITY_I18N, LEAD_FILTERS_I18N]) {
      expect(keysOf(d.en).sort()).toEqual(keysOf(d.ar).sort())
      for (const v of [...valuesOf(d.ar), ...valuesOf(d.en)]) expect(v.trim()).not.toBe("")
    }
  })

  it("no blanket 'verified' / 'active' claims in lead labels", () => {
    for (const locale of ["ar", "en"] as const) {
      const t = QUALITY_I18N[locale]
      const labels = [...valuesOf(t.activity), ...valuesOf(t.tier), ...valuesOf(t.operatingStatus), ...valuesOf(t.reason), ...valuesOf(t.reviewCheck)]
      for (const l of labels) {
        expect(l).not.toMatch(/\b(verified|active|reviewed recently)\b/i)
        expect(l).not.toMatch(/موثق|موثّق|متحقق منه|نشط/)
      }
    }
  })
})

const base: ResultQuality = {
  tier: "LOWER_CONFIDENCE", matchScore: 80, matchReasons: ["CATEGORY_MATCH"], activity: "uncertain", activityReasons: ["STATUS_UNKNOWN"],
  contactabilityScore: 35, contactReasons: ["PHONE_NUMBER_PLAN_VALID", "PHONE_CONNECTIVITY_NOT_VERIFIED"], operatingStatus: "unknown", latestReviewAt: null, phoneLineTypes: ["mobile"],
  provider: { operatingStatus: "unknown", operatingStatusAt: null, rating: null, reviewCount: null },
  checks: { review: null, website: null, phone: { checkedAt: "2026-10-20T10:00:00.000Z", numbers: 1, formatValid: 1, connectivityVerified: 0 } },
  lastFetchedAt: "2026-10-20T10:00:00.000Z",
}

describe("lead transparency rendering (RTL Arabic / LTR English)", () => {
  it("Arabic: RTL, separates source facts from our checks, and shows unrun checks as not run", () => {
    const html = renderToStaticMarkup(<QualitySection q={base} />)
    expect(html).toMatch(/dir="rtl"/)
    expect(html).toMatch(/lang="ar"/)
    const t = text(html)
    expect(t).toContain("من المصدر")
    expect(t).toContain("فحوصات جوميكسو")
    expect(t).toContain("تقديرنا")
    expect(t).toContain("مش متاح من المصدر")
    expect(t.match(/ما اشتغلش/g)).toHaveLength(2) // website + review checks never ran
    expect(t.match(/تاريخ آخر تقييم/g)).toHaveLength(1) // only the check label: no date row when none was retrieved
    expect(t).toContain("مش معناه إن الرقم بيرد")
  })

  it("English: LTR, same structure, dates only for checks that ran", () => {
    const q: ResultQuality = {
      ...base,
      tier: "PRIMARY", activity: "medium_confidence", latestReviewAt: "2026-09-01T00:00:00.000Z",
      provider: { operatingStatus: "operational", operatingStatusAt: "2026-10-20T10:00:00.000Z", rating: 4.4, reviewCount: 120 },
      checks: { ...base.checks!, review: { status: "FOUND", checkedAt: "2026-10-20T10:00:00.000Z" }, website: { status: "INCONCLUSIVE", detail: "TIMEOUT", checkedAt: "2026-10-20T10:00:00.000Z" } },
    }
    const html = renderToStaticMarkup(<QualitySection q={q} locale="en" />)
    expect(html).toMatch(/dir="ltr"/)
    const t = text(html)
    expect(t).toContain("From the source")
    expect(t).toContain("Operational (per source)")
    expect(t).toContain("Inconclusive (slow or protected)")
    expect(t).toContain("Latest review date")
    expect(t).not.toContain("Not run")
    expect(t).not.toMatch(/\bverified\b/i)
  })

  it("leads delivered before scoring say so instead of inventing an assessment", () => {
    expect(text(renderToStaticMarkup(<QualitySection q={{ ...base, activity: null }} locale="en" />))).toContain("Delivered before scoring existed")
  })
})

describe("onboarding filter panel", () => {
  const support = { statuses: "LOCAL", minRating: "LOCAL", minReviews: "LOCAL", verified: "LOCAL", includeTerms: "LOCAL", excludeTerms: "LOCAL", emailEnrichment: "UNSUPPORTED", sourceUpdatedRange: "UNSUPPORTED" } as const

  it("labels conditions vs preferences and disables what isn't available (Arabic)", () => {
    const html = renderToStaticMarkup(
      <LeadFilters value={{ ratingMode: "prefer", minRating: 4 }} onChange={() => {}} support={{ ...support, reviewRecency: "UNSUPPORTED", websiteCheck: "ENRICHMENT" }} enrichment={{ reviewRecency: { available: false, maxChecksPerCampaign: 20, reviewsPerPlace: 1, extraCredits: 0 }, websiteCheck: { available: true, extraCredits: 0 } }} open onToggle={() => {}} />,
    )
    const t = text(html)
    expect(html).toMatch(/dir="rtl"/)
    expect(t).toContain("شرط — بيستبعد")
    expect(t).toContain("تفضيل — ترتيب بس")
    expect(t).toContain("مش مفعّل حاليًا")
    // The element's own opening tag (attribute order varies with the component).
    const tagOf = (id: string) => html.match(new RegExp(`<[^>]*id="${id}"[^>]*>`))?.[0] ?? ""
    expect(tagOf("f-review-recency")).toMatch(/\sdisabled=""/)
    expect(tagOf("f-website-check")).not.toMatch(/\sdisabled=""/)
    // Rating is a star control with a readable value, not a dropdown.
    expect(tagOf("f-rating-input")).toMatch(/role="slider"/)
    expect(tagOf("f-rating-input")).toContain('aria-valuetext="4 نجوم أو أكتر"')
  })

  it("is collapsed by default", () => {
    const html = renderToStaticMarkup(<LeadFilters value={{}} onChange={() => {}} support={support} open={false} onToggle={() => {}} locale="en" />)
    expect(html).toMatch(/aria-expanded="false"/)
    expect(html).not.toContain(`id="lead-filters-body"`)
    expect(text(html)).toContain("Advanced filters")
  })

  it("contact requirements: plain words, email is not offered, a number may not answer", () => {
    const t = text(renderToStaticMarkup(<ContactRequirements requirePhone requireWebsite={false} preferWebsite onRequirePhone={() => {}} onWebsite={() => {}} locale="en" />))
    // Nothing we can't deliver is offered, and no internal labels at the moment of spending.
    expect(t).not.toMatch(/email/i)
    expect(t).not.toMatch(/current source|Applied by us/)
    expect(t).toContain("Website preferred")
    expect(t).toContain("does not mean it answers")
    const ar = text(renderToStaticMarkup(<ContactRequirements requirePhone requireWebsite={false} preferWebsite onRequirePhone={() => {}} onWebsite={() => {}} />))
    expect(ar).not.toMatch(/إيميل|المصدر|شرط|بيستبعد/)
    expect(ar).toContain("مش هيتحسب عليك")
    expect(ar).toContain("ما تردش")
  })
})

describe("calibration math (observations, not calibration)", () => {
  it("Wilson intervals show how little a small sample says", () => {
    expect(wilson(0, 0)).toBeNull()
    const [lo, hi] = wilson(2, 3)!
    expect(lo).toBeLessThan(0.3)
    expect(hi).toBeGreaterThan(0.9)
    expect(rate(2, 3).smallSample).toBe(true)
    expect(rate(20, MIN_SAMPLE).smallSample).toBe(false)
  })

  it("computes false closures, relevance and usability from judgements only", () => {
    const r = summarizeReviews(
      [
        { pool: "CLOSED", operating: "operating", relevant: null, duplicate: null, contact: "not_checked", predicted: { activityConfidence: "confirmed_closed" } },
        { pool: "CLOSED", operating: "closed", relevant: null, duplicate: null, contact: "not_checked", predicted: { activityConfidence: "confirmed_closed" } },
        { pool: "CLOSED", operating: "unknown", relevant: null, duplicate: null, contact: "not_checked", predicted: { activityConfidence: "confirmed_closed" } },
        { pool: "ACCEPTED", operating: "operating", relevant: true, duplicate: false, contact: "usable", predicted: { activityConfidence: "high_confidence", matchScore: 90, contactabilityScore: 65 } },
        { pool: "ACCEPTED", operating: "closed", relevant: false, duplicate: true, contact: "unusable", predicted: { activityConfidence: "uncertain", matchScore: 30, contactabilityScore: 0 } },
      ],
      { lowMatchThreshold: 50, minContactabilityScore: 0 },
    )
    expect(r.falseClosure).toMatchObject({ n: 2, hits: 1, rate: 0.5, smallSample: true })
    expect(r.irrelevant).toMatchObject({ n: 2, hits: 1 })
    expect(r.usableContact).toMatchObject({ n: 2, hits: 1 })
    expect(r.byActivity.high_confidence).toMatchObject({ n: 1, hits: 1 })
    expect(r.byActivity.uncertain).toMatchObject({ n: 1, hits: 0 })
    expect(r.match.relevantAtOrAbove).toMatchObject({ n: 1, hits: 1 })
    expect(r.match.relevantBelow).toMatchObject({ n: 1, hits: 0 })
  })
})
