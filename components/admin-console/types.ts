/** Client-side shapes of the admin provider/cost APIs (JSON-serialized). */

export interface CostModel {
  perRun?: number
  perQuery?: number
  perRawRecord?: number
  perDetailCall?: number
  perEnrichmentCall?: number
  fixedMinimum?: number
}

export interface SourceProviderRow {
  id: string
  key: string
  adapterKey: string
  name: string
  enabled: boolean
  isDemo: boolean
  priority: number
  permittedUses: string[]
  rightsStatus: "UNREVIEWED" | "APPROVED" | "RESTRICTED" | "BLOCKED"
  rightsReviewedAt: string | null
  rightsNotes: string | null
  supportedIntents: string[]
  supportedCategories: string[]
  supportedRegions: string[]
  currency: string
  costModel: CostModel | null
  fxRateToEgp: number
  fxRateUpdatedAt: string | null
  maxRecordsPerRequest: number
  concurrency: number
  rateLimitPerMinute: number
  timeoutMs: number
  retryCount: number
  dailySpendCapEgp: number
  monthlySpendCapEgp: number
  maxSpendPerJobEgp: number
  fallbackEligible: boolean
  freshnessDays: number
  minQualityScore: number
  requiredFields: string[]
  health: "UNKNOWN" | "HEALTHY" | "DEGRADED" | "DOWN"
  lastHealthCheckAt: string | null
  lastHealthMessage: string | null
  lastLatencyMs: number | null
  circuitState: "CLOSED" | "OPEN" | "HALF_OPEN"
  circuitOpenedUntil: string | null
  consecutiveFailures: number
  configVersion: number
  updatedAt: string
}

export interface ProviderConsoleRow {
  provider: SourceProviderRow
  adapter: { displayName: string; fields: string[]; rightsSummary: string; docsUrl: string | null; displayRestricted: boolean } | null
  installed: boolean
  pricing: {
    model: "FREE" | "FREE_TIER" | "PAID"
    summary: string
    pricingUrl: string | null
    /** No price configured on a FREE/FREE_TIER adapter: usage is kept inside the free quota. */
    freeMode: boolean
    quota: { unit: "requests" | "records"; perDay?: number; perMonth?: number } | null
    usedToday: number
    usedMonth: number
  } | null
  credentials: { envVar: string; present: boolean; masked: string | null }[]
  eligibility: { eligible: boolean; reasons: string[] }
  metrics30d: {
    calls: number
    raw: number
    qualified: number
    duplicatePct: number | null
    unusablePct: number | null
    cacheHits: number
    cacheHitRate: number | null
    costEgp: number
    costPer1000RawEgp: number | null
    costPer1000QualifiedEgp: number | null
    avgLatencyMs: number | null
    errors: number
  }
  failures24h: number
  spend: { today: number; month: number }
  latestObservedCost: { costVendor: number; currency: string; kind: string; at: string } | null
  fxStale: boolean
  coverage: { governorateKey: string | null; categoryKey: string | null; count: number }[]
}

export interface RoutingPolicy {
  id: string
  key: string
  mode: "MANUAL_PRIMARY" | "CHEAPEST_ELIGIBLE" | "QUALITY_FIRST" | "AUTO_BALANCED"
  primaryProviderKey: string | null
  fallbackChain: string[]
  useCacheFirst: boolean
  killSwitch: boolean
  targetGrossMarginPct: number
  maxInternalCostPerRecordEgp: number
  infraCostPerRecordEgp: number
  paymentCostPct: number
  globalDailySpendCapEgp: number
  version: number
  updatedAt: string
}

export interface ProvidersResponse {
  policy: RoutingPolicy
  providers: ProviderConsoleRow[]
  installedNotConfigured: string[]
}

export interface VersionRow {
  id: string
  version: number
  snapshot: Record<string, unknown>
  changedById: string | null
  reason: string | null
  createdAt: string
}
