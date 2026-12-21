import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { PROVIDER_NAME_RE, PUBLIC_BUSINESS_DATA_LABEL } from "@/server/public/confidential"
import type { SourceProvider } from "@prisma/client"
import { NO_CAPABILITIES, deriveCapabilities, type CapabilityInputs } from "@/server/public/capabilities"
import { faqFor } from "@/components/public/landing/faq"
import { readFileSync, readdirSync } from "fs"
import path from "path"
import { HOME, POLICY, PRICING } from "@/content/copy"
import { BILLING_NOTE } from "@/content/plans"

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
    payments: { enabled: true, destinationNumber: "01000000000", recipientName: "Gomexo" },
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
    // Public pages describe the kind of data, never the vendor (server/public/confidential.ts).
    expect(c.sources[0]).toBe(PUBLIC_BUSINESS_DATA_LABEL)
    expect(c.sources[0]).not.toMatch(PROVIDER_NAME_RE)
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

describe("faqFor", () => {
  it("only answers that hold right now", () => {
    expect(faqFor(NO_CAPABILITIES).map((f) => f.id)).toEqual(["intent", "expiry", "contacts", "failure"])
    expect(faqFor({ ...NO_CAPABILITIES, trial: true, checkout: true }).map((f) => f.id)).toEqual(["intent", "try", "expiry", "contacts", "failure", "topup"])
  })
})

describe("faqFor answers follow AI availability", () => {
  it("uses the data-only answer while AI is off", () => {
    const intent = (ai: boolean) => faqFor({ ...NO_CAPABILITIES, ai }).find((f) => f.id === "intent")!.a
    expect(intent(false)).not.toMatch(/زاوية|الاقتراح/)
    expect(intent(true)).toMatch(/الاقتراح/)
  })
})

describe("landing v5 (all dark)", () => {
  const ROOT = path.resolve(__dirname, "../..")
  const files = [
    ...readdirSync(path.join(ROOT, "components/public/landing"))
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => `components/public/landing/${f}`),
    "components/public/site-header.tsx",
    "app/page.tsx",
    "app/for/[industry]/page.tsx",
  ]
  const src = files.map((f) => ({ f, t: readFileSync(path.join(ROOT, f), "utf8") }))

  it("has no light surfaces or white washes (the whole product is dark)", () => {
    const light = /(?<![\w-])bg-white(?![\w/-])|#fff(?:fff)?(?![0-9a-f])|rgba\(255,\s*255,\s*255,\s*0?\.[5-9]|bg-slate-(?:50|100)\b|themeColor: "#fff/i
    for (const { f, t } of src) expect(t, f).not.toMatch(light)
  })

  it("the root layout is dark (class, colour scheme, browser bar)", () => {
    const layout = readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8")
    expect(layout).toMatch(/className=\{`dark /)
    expect(layout).toMatch(/themeColor: "#070D1E"/)
    expect(layout).toMatch(/colorScheme: "dark"/)
  })

  it("no heavy blur on phones (backdrop blur or >=8px blur only behind an sm:/md:/lg: prefix)", () => {
    // Small blurs (the masked client names) are cheap and allowed everywhere.
    const heavy = /(?<![\w:-])(backdrop-blur(-\w+|-\[[^\]]+\])?|blur(-(md|lg|xl|2xl|3xl))?|blur-\[(?:[89]|\d{2,})px\])(?![\w-])|max-sm:(backdrop-)?blur/
    for (const { f, t } of src) expect(t.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""), f).not.toMatch(heavy)
  })

  it("has no audiences section", () => {
    expect("audiences" in HOME).toBe(false)
  })

  it("bills truthfully: only duplicates and no-contact records are struck as free", () => {
    expect(HOME.trust.receipt.skipped).toEqual(["عميل مكرر", "من غير بيانات تواصل"])
    expect(HOME.trust.receipt.counted.label).not.toMatch(/مؤهل/)
    for (const s of [BILLING_NOTE.body, POLICY.chargeOnDelivery]) expect(s).not.toMatch(/الناقص|المؤهلين|مش مطابق/)
    // Only the phone/website the buyer asked for is a free skip — never area or type, so never a vague «شرط».
    const billing = [BILLING_NOTE.body, POLICY.chargeOnDelivery, ...PRICING.unitsExplained.map((u) => u.body), JSON.stringify(PRICING)]
    for (const s of billing) expect(s).not.toMatch(/شرط حطيته|مش مطابق/)
    expect(BILLING_NOTE.body).toContain("ناقصه التليفون أو الموقع اللي طلبته")
  })
})
