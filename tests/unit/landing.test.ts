import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { SourceProvider } from "@prisma/client"
import { NO_CAPABILITIES, deriveCapabilities, type CapabilityInputs } from "@/server/public/capabilities"
import { valueHighlight, type PublicPackage } from "@/components/public/pricing/package-cards"
import { faqFor } from "@/components/public/landing/faq"

function provider(over: Partial<SourceProvider>): SourceProvider {
  return {
    id: over.key ?? "p", key: "p", adapterKey: "demo", name: "P", enabled: true, isDemo: false, priority: 100,
    permittedUses: ["DISPLAY"], rightsStatus: "APPROVED", rightsReviewedAt: null, rightsNotes: null, credentialEnvVar: null,
    supportedIntents: [], supportedCategories: [], supportedRegions: [], currency: "USD", costModel: {}, fxRateToEgp: 1, fxRateUpdatedAt: null,
    maxRecordsPerRequest: 20, concurrency: 1, rateLimitPerMinute: 30, timeoutMs: 30000, retryCount: 2,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true, freshnessDays: 30, minQualityScore: 0, requiredFields: [],
    health: "HEALTHY", lastHealthCheckAt: null, lastHealthMessage: null, lastLatencyMs: null, circuitState: "CLOSED", circuitOpenedUntil: null,
    consecutiveFailures: 0, configVersion: 1, createdAt: new Date(), updatedAt: new Date(),
    ...over,
  } as SourceProvider
}

const ALL_USES = ["DISPLAY", "EXPORT", "REUSE", "CACHE"]

/** Target production config: Outscraper is the only discovery source (Yellow Pages row kept, retired). */
function prodLike(over: Partial<CapabilityInputs> = {}, os: Partial<SourceProvider> = {}): CapabilityInputs {
  return {
    policy: { mode: "MANUAL_PRIMARY", primaryProviderKey: "outscraper", fallbackChain: [], killSwitch: false },
    providers: [
      provider({ key: "local_cache", adapterKey: "local_cache", permittedUses: ALL_USES }),
      provider({ key: "yellowpages_eg", adapterKey: "yellowpages_eg", permittedUses: ALL_USES }),
      provider({ key: "outscraper", adapterKey: "outscraper", permittedUses: ALL_USES, credentialEnvVar: "OUTSCRAPER_API_KEY", ...os }),
      provider({ key: "demo", adapterKey: "demo", isDemo: true, permittedUses: ALL_USES }),
    ],
    stats: {},
    trialPreviewLimit: 10,
    payments: { enabled: true, destinationNumber: "01000000000", recipientName: "Gowasel" },
    aiAvailable: false,
    ...over,
  }
}

describe("deriveCapabilities (what public pages may claim)", () => {
  // Outscraper is eligible only with its key configured (server-side env).
  beforeAll(() => void (process.env.OUTSCRAPER_API_KEY = "test-key"))
  afterAll(() => void delete process.env.OUTSCRAPER_API_KEY)

  it("production config: real data, export, free preview, checkout — no AI", () => {
    const c = deriveCapabilities(prodLike())
    expect(c).toMatchObject({ realData: true, export: true, trial: true, trialSize: 10, checkout: true, ai: false })
    expect(c.sources).toHaveLength(1)
    expect(c.sources[0]).toContain("Google Maps (via Outscraper)")
  })

  it("a stored Yellow Pages primary (pre-migration config) is NOT real data — retired, no fallback", () => {
    const c = deriveCapabilities(prodLike({ policy: { mode: "MANUAL_PRIMARY", primaryProviderKey: "yellowpages_eg", fallbackChain: ["outscraper"], killSwitch: false } }))
    expect(c).toMatchObject({ realData: false, trial: false, sources: [] })
  })

  it("no real source: no real-data, export or preview claims", () => {
    const c = deriveCapabilities(prodLike({}, { rightsStatus: "UNREVIEWED" }))
    expect(c).toMatchObject({ realData: false, export: false, trial: false, trialSize: 0, sources: [] })
  })

  it("demo primary never counts as real data", () => {
    const c = deriveCapabilities(prodLike({ policy: { mode: "MANUAL_PRIMARY", primaryProviderKey: "demo", fallbackChain: [], killSwitch: false } }))
    expect(c).toMatchObject({ realData: false, export: false, trial: false })
  })

  it("display-only source: no export claim", () => {
    expect(deriveCapabilities(prodLike({}, { permittedUses: ["DISPLAY", "CACHE"] })).export).toBe(false)
  })

  it("kill switch turns real data off", () => {
    const c = deriveCapabilities(prodLike({ policy: { mode: "MANUAL_PRIMARY", primaryProviderKey: "outscraper", fallbackChain: [], killSwitch: true } }))
    expect(c.realData).toBe(false)
  })

  it("checkout needs a destination number and recipient", () => {
    expect(deriveCapabilities(prodLike({ payments: { enabled: true, destinationNumber: "", recipientName: "x" } })).checkout).toBe(false)
  })

  it("no preview when the trial limit is 0", () => {
    expect(deriveCapabilities(prodLike({ trialPreviewLimit: 0 }))).toMatchObject({ realData: true, trial: false })
  })
})

describe("valueHighlight (no made-up 'most popular')", () => {
  const pkg = (key: string, price: number, credits: number): PublicPackage => ({ key, name: key, priceMinor: price * 100, credits, aiInsights: 0, deepResearch: 0, exportAllowed: true })

  it("highlights the middle package by its real per-company saving", () => {
    // Production prices: 149/100, 399/400, 899/1000.
    expect(valueHighlight([pkg("starter-100", 149, 100), pkg("growth-400", 399, 400), pkg("pro-1000", 899, 1000)], 1)).toEqual({ key: "growth-400", pct: 33, base: "starter-100" })
  })

  it("no highlight with fewer than 3 packages or no real saving", () => {
    expect(valueHighlight([pkg("a", 100, 100), pkg("b", 200, 200)], 1)).toBeNull()
    expect(valueHighlight([pkg("a", 100, 100), pkg("b", 200, 200), pkg("c", 300, 300)], 1)).toBeNull()
  })
})

describe("faqFor", () => {
  it("only answers that hold right now", () => {
    expect(faqFor(NO_CAPABILITIES).map((f) => f.id)).toEqual(["intent", "contacts", "failure", "sending"])
    expect(faqFor({ ...NO_CAPABILITIES, trial: true, checkout: true }).map((f) => f.id)).toEqual(["intent", "contacts", "try", "topup", "failure", "sending"])
  })
})

describe("faqFor answers follow AI availability", () => {
  it("uses the data-only answer while AI is off", () => {
    const intent = (ai: boolean) => faqFor({ ...NO_CAPABILITIES, ai }).find((f) => f.id === "intent")!.a
    expect(intent(false)).not.toMatch(/زاوية|الاقتراح/)
    expect(intent(true)).toMatch(/الاقتراح/)
  })
})
