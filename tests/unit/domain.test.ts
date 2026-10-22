import { describe, expect, it } from "vitest"
import { resolveIdentity, scoreCandidate, type IdentityCandidate } from "@/server/discovery/identity"
import { coverageScore, completenessOf, qualify } from "@/server/discovery/qualify"
import { canTransition, assertTransition, isTerminal } from "@/server/search/state"
import { canonicalizeQuery, queryHash } from "@/server/search/query"
import { computeVendorCost, effectiveCostPerQualified, packageMargin, toEgp } from "@/server/providers/cost"
import { csvCell, guardFormula, toCsv } from "@/server/exports/escape"
import { effectiveUses } from "@/server/discovery/persist"
import { highRiskProviderChanges } from "@/server/providers/admin"
import { orderByMode } from "@/server/providers/routing"
import { AppError } from "@/server/errors"
import type { ProviderRuntimeConfig } from "@/server/providers/types"
import type { SourceProvider } from "@prisma/client"

const base: IdentityCandidate = {
  id: "a", displayName: "مطعم النخيل", categoryKey: "restaurants", governorateKey: "cairo", cityKey: "cairo-city",
  districtKey: "nasr-city", lat: 30.05, lng: 31.33, phones: ["+201001234567"], domain: "nakheel.com",
}

describe("identity resolution / branches", () => {
  it("auto-merges the same place seen twice", () => {
    const d = resolveIdentity({ ...base, displayName: "مطعم النخيل" }, [base])
    expect(d.action).toBe("MATCH")
  })
  it("never merges distinct branches that share phone + domain", () => {
    const branch = { ...base, districtKey: "heliopolis", lat: 30.09, lng: 31.32 } // ~4.5km away
    const d = resolveIdentity(branch, [base])
    expect(d.action).toBe("NEW")
    expect(scoreCandidate(branch, base).distinctBranch).toBe(true)
  })
  it("does not merge on a single shared phone", () => {
    const other = { ...base, displayName: "صيدلية الشفاء", categoryKey: "pharmacies", domain: null, lat: null, lng: null }
    expect(resolveIdentity(other, [{ ...base, lat: null, lng: null }]).action).toBe("NEW")
  })
  it("sends ambiguous candidates to admin review", () => {
    const fuzzy = { ...base, displayName: "النخيل جريل", lat: null, lng: null, domain: null }
    const d = resolveIdentity(fuzzy, [{ ...base, lat: null, lng: null }])
    expect(d.action).toBe("NEW_WITH_REVIEW")
  })
})

describe("qualification + completeness", () => {
  const rules = { anyOf: ["phone", "website"] as ("phone" | "website" | "email")[], requirePhone: false, requireWebsite: false, minCoverageScore: 0, providerRequiredFields: [] }
  const rec = { displayName: "x", categoryKey: "restaurants", address: null, phones: [] as string[], website: null as string | null, emails: [] as string[], lat: null, lng: null, governorateKey: "cairo" }
  it("rejects records without any contact channel", () => {
    expect(qualify(rec, rules)).toMatchObject({ qualified: false, reason: "NO_CONTACT_CHANNEL" })
  })
  it("accepts a record with a phone", () => {
    expect(qualify({ ...rec, phones: ["+201001234567"] }, rules).qualified).toBe(true)
  })
  it("enforces user requirements", () => {
    expect(qualify({ ...rec, phones: ["+201001234567"] }, { ...rules, requireWebsite: true })).toMatchObject({ qualified: false, reason: "WEBSITE_REQUIRED" })
  })
  it("rejects permanently closed businesses", () => {
    expect(qualify({ ...rec, phones: ["+2010"], closed: true }, rules)).toMatchObject({ qualified: false, reason: "CLOSED" })
  })
  it("computes a 0..100 coverage score", () => {
    expect(coverageScore(completenessOf({ ...rec, phones: ["p"], website: "w", emails: ["e"], address: "a", lat: 1, lng: 1 }))).toBe(100)
    expect(coverageScore(completenessOf(rec))).toBe(30)
  })
})

describe("job state machine", () => {
  it("allows only valid transitions", () => {
    expect(canTransition("QUEUED", "RUNNING")).toBe(true)
    expect(canTransition("RUNNING", "COMPLETED")).toBe(true)
    expect(canTransition("RUNNING", "QUEUED")).toBe(true)
    expect(canTransition("COMPLETED", "RUNNING")).toBe(false)
    expect(canTransition("CANCELLED", "COMPLETED")).toBe(false)
    expect(canTransition("QUEUED", "COMPLETED")).toBe(false)
    expect(() => assertTransition("FAILED", "RUNNING")).toThrow(AppError)
    expect(isTerminal("PARTIAL")).toBe(true)
  })
})

describe("query canonicalization", () => {
  const q = { intent: "BUSINESS" as const, mode: "PAID" as const, governorateKey: "cairo", requestedCount: 10, requirePhone: false, requireWebsite: false }
  it("resolves categories from Arabic keywords", () => {
    expect(canonicalizeQuery({ ...q, keywords: "مطاعم" }).categoryKey).toBe("restaurants")
  })
  it("rejects unknown geography instead of widening the search", () => {
    expect(() => canonicalizeQuery({ ...q, governorateKey: "atlantis", categoryKey: "restaurants" })).toThrow(AppError)
    expect(() => canonicalizeQuery({ ...q, categoryKey: "restaurants", districtKey: "nasr-city" })).toThrow(AppError)
  })
  it("requires a category or keywords", () => {
    expect(() => canonicalizeQuery(q)).toThrow(AppError)
  })
  it("hash ignores count/mode but not filters", () => {
    const a = canonicalizeQuery({ ...q, categoryKey: "restaurants" })
    const b = canonicalizeQuery({ ...q, categoryKey: "restaurants", requestedCount: 99 })
    const c = canonicalizeQuery({ ...q, categoryKey: "cafes" })
    expect(queryHash(a)).toBe(queryHash(b))
    expect(queryHash(a)).not.toBe(queryHash(c))
  })
})

describe("vendor cost math", () => {
  it("applies the configured formula and minimum", () => {
    expect(computeVendorCost({ perRawRecord: 0.003, perRun: 0.01 }, { runs: 1, rawRecords: 100 })).toBeCloseTo(0.31)
    expect(computeVendorCost({ perRawRecord: 0.001, fixedMinimum: 1 }, { runs: 1, rawRecords: 10 })).toBe(1)
    expect(computeVendorCost({ fixedMinimum: 1 }, {})).toBe(0)
    expect(toEgp(2, 50)).toBe(100)
  })
  it("effective cost per qualified is N/A for zero yield", () => {
    expect(effectiveCostPerQualified(10, 0)).toBeNull()
    expect(effectiveCostPerQualified(10, 4)).toBe(2.5)
  })
  it("package margin uses observed cost", () => {
    const m = packageMargin({ packagePriceEgp: 149, packageCredits: 100, creditsPerRecord: 1, costPerQualifiedEgp: 0.5, infraCostPerRecordEgp: 0.02, paymentCostPct: 0 })
    expect(m.records).toBe(100)
    expect(m.cost).toBe(52)
    expect(m.marginPct).toBeCloseTo(65.1, 1)
    expect(packageMargin({ packagePriceEgp: 149, packageCredits: 100, creditsPerRecord: 1, costPerQualifiedEgp: null, infraCostPerRecordEgp: 0, paymentCostPct: 0 }).margin).toBeNull()
  })
})

describe("export escaping (CSV/formula injection)", () => {
  it("neutralizes formula triggers", () => {
    expect(guardFormula("=HYPERLINK(\"x\")")).toBe("'=HYPERLINK(\"x\")")
    expect(guardFormula("+201001234567")).toBe("'+201001234567")
    expect(guardFormula("-1")).toBe("'-1")
    expect(guardFormula("@SUM(A1)")).toBe("'@SUM(A1)")
    expect(guardFormula("مطعم")).toBe("مطعم")
  })
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""')
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"')
    expect(csvCell(null)).toBe("")
  })
  it("emits a UTF-8 BOM for Arabic in Excel", () => {
    expect(toCsv(["الاسم"], [["مطعم"]]).startsWith("﻿")).toBe(true)
  })
})

describe("rights / retention", () => {
  const cfg = (o: Partial<ProviderRuntimeConfig>): ProviderRuntimeConfig => ({
    key: "x", adapterKey: "x", name: "x", isDemo: false, permittedUses: ["DISPLAY", "EXPORT", "REUSE"], rightsStatus: "APPROVED",
    currency: "USD", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 10, rateLimitPerMinute: 0, timeoutMs: 1000, retryCount: 0,
    dailySpendCapEgp: 1, monthlySpendCapEgp: 1, maxSpendPerJobEgp: 1, freshnessDays: 30, requiredFields: [], configVersion: 1, ...o,
  })
  it("display-restricted sources can never be exported even if an admin allows it", () => {
    const uses = effectiveUses(cfg({}), { contentUses: ["DISPLAY"], identifierUses: ["DISPLAY", "CACHE"], contentRetentionDays: 30, displayRestricted: true })
    expect(uses).toEqual(["DISPLAY"])
  })
  it("RESTRICTED rights status narrows to display-only", () => {
    expect(effectiveUses(cfg({ rightsStatus: "RESTRICTED" }), { contentUses: ["DISPLAY", "EXPORT"], identifierUses: [], contentRetentionDays: 30, displayRestricted: false })).toEqual(["DISPLAY"])
  })
  it("admin-approved rights govern unrestricted sources", () => {
    expect(effectiveUses(cfg({}), { contentUses: ["DISPLAY"], identifierUses: [], contentRetentionDays: 30, displayRestricted: false }).sort()).toEqual(["DISPLAY", "EXPORT", "REUSE"])
  })
})

describe("provider admin safety", () => {
  const current = { enabled: false, permittedUses: ["DISPLAY"], rightsStatus: "UNREVIEWED", dailySpendCapEgp: 100, monthlySpendCapEgp: 1000, maxSpendPerJobEgp: 50, costModel: { perRawRecord: 0.003 }, fxRateToEgp: 50 } as unknown as SourceProvider
  it("flags high-risk changes", () => {
    expect(highRiskProviderChanges(current, { enabled: true })).toContain("ENABLE_PROVIDER")
    expect(highRiskProviderChanges(current, { permittedUses: ["DISPLAY", "EXPORT"] })).toContain("WIDEN_DATA_RIGHTS")
    expect(highRiskProviderChanges(current, { dailySpendCapEgp: 500 })).toContain("RAISE_dailySpendCapEgp")
    expect(highRiskProviderChanges(current, { fxRateToEgp: 70 })).toContain("FX_CHANGE_GT_20PCT")
    expect(highRiskProviderChanges(current, { priority: 3 })).toEqual([])
  })
  it("orders providers by routing mode", () => {
    const mk = (key: string, priority: number, perRaw: number) => ({ p: { key, priority, costModel: { perRawRecord: perRaw }, fxRateToEgp: 1, maxRecordsPerRequest: 10, fallbackEligible: true } as unknown as SourceProvider, stats: { qualifiedYield: null, costPerQualifiedEgp: null } })
    const list = [mk("a", 1, 0.5), mk("b", 2, 0.1)]
    expect(orderByMode("CHEAPEST_ELIGIBLE", list, { primaryProviderKey: null, fallbackChain: [] }).map((x) => x.p.key)).toEqual(["b", "a"])
    expect(orderByMode("MANUAL_PRIMARY", list, { primaryProviderKey: "a", fallbackChain: ["b"] }).map((x) => x.p.key)).toEqual(["a", "b"])
    expect(orderByMode("MANUAL_PRIMARY", list, { primaryProviderKey: "b", fallbackChain: [] }).map((x) => x.p.key)).toEqual(["b"])
  })
})
