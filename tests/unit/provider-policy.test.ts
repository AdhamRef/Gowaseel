import { describe, expect, it } from "vitest"
import type { SourceProvider } from "@prisma/client"
import {
  applyLeadFilters,
  canonicalFilters,
  hasHardAttributeFilter,
  hasLocalPostFilter,
  leadFiltersSchema,
  preferenceScore,
  unsupportedFilters,
} from "@/server/discovery/filters"
import { canonicalizeQuery, queryHash } from "@/server/search/query"
import { checkEligibility, selectPrimary } from "@/server/providers/routing"
import { getAdapter, isRetiredAdapter, listAdapters } from "@/server/providers/registry"

const subject = (attributes: Record<string, unknown> = {}, name = "مطعم النيل", cats = ["Restaurant"]) => ({ displayName: name, rawCategories: cats, attributes })

describe("lead filters — hard filters", () => {
  it("excludes only when the source says it fails; unknown passes by default", () => {
    const f = { minRating: 4 }
    expect(applyLeadFilters(subject({ rating: 4.6 }), f)).toEqual({ pass: true })
    expect(applyLeadFilters(subject({ rating: 3.9 }), f)).toEqual({ pass: false, reason: "RATING_BELOW_MIN" })
    expect(applyLeadFilters(subject({}), f)).toEqual({ pass: true })
    expect(applyLeadFilters(subject({}), { ...f, excludeUnknown: true })).toEqual({ pass: false, reason: "RATING_UNKNOWN" })
  })

  it("review count, status and owner-claimed listing", () => {
    expect(applyLeadFilters(subject({ reviewCount: 3 }), { minReviews: 10 })).toMatchObject({ pass: false, reason: "REVIEWS_BELOW_MIN" })
    expect(applyLeadFilters(subject({ businessStatus: "CLOSED_TEMPORARILY" }), { statuses: ["OPERATIONAL"] })).toMatchObject({ pass: false, reason: "STATUS_EXCLUDED" })
    expect(applyLeadFilters(subject({ businessStatus: "OPERATIONAL" }), { statuses: ["OPERATIONAL"] }).pass).toBe(true)
    expect(applyLeadFilters(subject({ verified: false }), { verified: "require" })).toMatchObject({ pass: false, reason: "NOT_VERIFIED" })
    expect(applyLeadFilters(subject({ verified: false }), { verified: "prefer" }).pass).toBe(true)
  })

  it("include / exclude terms on name and categories (Arabic-normalised)", () => {
    expect(applyLeadFilters(subject({}, "كافيه الياسمين"), { excludeTerms: ["كافيه"] })).toMatchObject({ pass: false, reason: "EXCLUDED_TERM" })
    expect(applyLeadFilters(subject({}, "عيادة د. أحمد", ["Dentist"]), { includeTerms: ["dentist"] }).pass).toBe(true)
    expect(applyLeadFilters(subject({}, "مطعم"), { includeTerms: ["أسنان"] })).toMatchObject({ pass: false, reason: "NO_INCLUDED_TERM" })
  })

  it("a rating preference never excludes — it only ranks", () => {
    const f = { minRating: 4.5, ratingMode: "prefer" as const }
    expect(applyLeadFilters(subject({ rating: 2 }), f).pass).toBe(true)
    expect(preferenceScore({ ...subject({ rating: 4.8 }), website: null }, f)).toBeGreaterThan(preferenceScore({ ...subject({ rating: 2 }), website: null }, f))
    expect(preferenceScore({ ...subject({}), website: "https://x.example" }, { preferWebsite: true })).toBe(2)
  })
})

describe("lead filters — canonical form and support", () => {
  it("drops defaults so equal intents hash equally; no filters keeps old hashes", () => {
    expect(canonicalFilters({ verified: "any", statuses: ["OPERATIONAL", "CLOSED_TEMPORARILY"], excludeUnknown: true })).toBeNull()
    const base = { intent: "BUSINESS" as const, mode: "PAID" as const, categoryKey: "restaurants", governorateKey: "cairo", requestedCount: 10, requirePhone: false, requireWebsite: false }
    expect(queryHash(canonicalizeQuery(base))).toBe(queryHash(canonicalizeQuery({ ...base, filters: { verified: "any" } })))
    expect(queryHash(canonicalizeQuery(base))).not.toBe(queryHash(canonicalizeQuery({ ...base, filters: { minRating: 4 } })))
  })

  it("rejects unknown filter keys (no silent extras)", () => {
    expect(leadFiltersSchema.safeParse({ updatedAfter: "2026-01-01" }).success).toBe(false)
  })

  it("classifies local post-filters and refuses filters the source can't honour", () => {
    expect(hasHardAttributeFilter({ minRating: 4, ratingMode: "prefer" })).toBe(false)
    expect(hasLocalPostFilter({ excludeTerms: ["x"] })).toBe(true)
    expect(unsupportedFilters({ minRating: 4, excludeTerms: ["xx"] }, { minRating: "LOCAL" })).toEqual(["excludeTerms"])
    expect(unsupportedFilters({ minRating: 4 }, undefined)).toEqual(["minRating"])
    const os = getAdapter("outscraper")!.capabilities.filterSupport
    expect(unsupportedFilters({ minRating: 4, minReviews: 5, statuses: ["OPERATIONAL"], verified: "require", excludeTerms: ["ab"], includeTerms: ["cd"] }, os)).toEqual([])
    expect(os?.sourceUpdatedRange).toBe("UNSUPPORTED")
    expect(os?.emailEnrichment).toBe("UNSUPPORTED")
  })
})

function provider(over: Partial<SourceProvider>): SourceProvider {
  return {
    id: "x", key: "p", adapterKey: "demo", name: "P", enabled: true, isDemo: false, priority: 100, permittedUses: ["DISPLAY"], rightsStatus: "APPROVED",
    rightsReviewedAt: null, rightsNotes: null, credentialEnvVar: null, supportedIntents: [], supportedCategories: [], supportedRegions: [], currency: "USD",
    costModel: {}, fxRateToEgp: 1, fxRateUpdatedAt: null, maxRecordsPerRequest: 20, concurrency: 1, rateLimitPerMinute: 30, timeoutMs: 30000, retryCount: 2,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true, freshnessDays: 30, minQualityScore: 0, requiredFields: [],
    health: "HEALTHY", lastHealthCheckAt: null, lastHealthMessage: null, lastLatencyMs: null, circuitState: "CLOSED", circuitOpenedUntil: null,
    consecutiveFailures: 0, configVersion: 1, createdAt: new Date(), updatedAt: new Date(), ...over,
  } as SourceProvider
}

describe("provider policy — Outscraper only", () => {
  it("only Outscraper (+ cache and demo) are installed; Yellow Pages and the others are retired", () => {
    expect(listAdapters().map((a) => a.capabilities.adapterKey).sort()).toEqual(["demo", "local_cache", "outscraper"])
    for (const k of ["yellowpages_eg", "google_places", "apify", "serpapi_maps", "geoapify", "osm_overpass"]) {
      expect(isRetiredAdapter(k)).toBe(true)
      expect(checkEligibility(provider({ key: k, adapterKey: k }))).toEqual({ eligible: false, reasons: ["PROVIDER_RETIRED"] })
    }
  })

  it("selects exactly the policy's primary — never a fallback, never an auto-picked source", () => {
    const os = provider({ key: "outscraper", adapterKey: "outscraper" })
    const demo = provider({ key: "demo", adapterKey: "demo", isDemo: true })
    expect(selectPrimary([demo, os], { primaryProviderKey: "outscraper" })?.key).toBe("outscraper")
    // Primary not eligible → null (the job is refused), even though demo is eligible.
    expect(selectPrimary([demo], { primaryProviderKey: "outscraper" })).toBeNull()
  })
})
