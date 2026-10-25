import type { CanonicalQuery } from "../search/query"

/**
 * DiscoveryProvider contract. Every source adapter (licensed DB, vendor API,
 * demo fixtures) implements this. Adapters are code: an admin can only
 * enable/route between INSTALLED adapters, never "add" one by typing a name.
 * See docs/PROVIDER_ADAPTER_CONTRACT.md.
 */

export type PermittedUse = "DISPLAY" | "EXPORT" | "REUSE" | "CACHE"

export interface FieldRights {
  /** Uses allowed for content fields (name, phone, address, website...). */
  contentUses: PermittedUse[]
  /** Uses allowed for the external identifier (e.g. a Google Place ID). */
  identifierUses: PermittedUse[]
  /** Retention for content evidence in days (null = per admin policy). */
  contentRetentionDays: number | null
  /** True when provider terms impose display conditions (attribution etc.). */
  displayRestricted: boolean
  attribution?: string
}

/**
 * How a source is billed by its vendor.
 *  - FREE: no billing exists (open data / own DB / demo).
 *  - FREE_TIER: the vendor gives a free allowance, then bills.
 *  - PAID: every call costs money.
 */
export type PricingModel = "FREE" | "FREE_TIER" | "PAID"

/** Vendor free allowance, expressed in units we record on every cost event. */
export interface FreeQuota {
  unit: "requests" | "records"
  perDay?: number
  perMonth?: number
}

export interface ProviderPricing {
  model: PricingModel
  /**
   * The allowance Gowasel stays under while the provider runs in "free
   * mode" (no cost model configured). Set a little BELOW the vendor's
   * published limit; override per deployment with
   * PROVIDER_QUOTA_<KEY>_PER_DAY / _PER_MONTH.
   */
  freeQuota?: FreeQuota
  /**
   * Upper bound of vendor requests one page of `limit` records costs
   * (default 1). Scrapers that fetch a detail page per listing cost more.
   */
  requestsPerPage?: (limit: number) => number
  /** Human summary of the vendor's published pricing (verify before relying on it). */
  summary: string
  pricingUrl?: string
}

export interface ProviderCapabilities {
  adapterKey: string
  pricing: ProviderPricing
  displayName: string
  isDemo: boolean
  regions: string[] // ISO country codes
  /** Category keys, or ["*"] for any. */
  categories: string[]
  intents: ("INDIVIDUAL" | "BUSINESS")[]
  fields: string[]
  maxPageSize: number
  supportsPaging: boolean
  requiresCredentials: boolean
  credentialEnvVars: string[]
  docsUrl?: string
  /** What the adapter author knows about terms; admin must still review. */
  rightsSummary: string
  /** Default rights; admin-reviewed SourceProvider.permittedUses can only narrow these. */
  defaultRights: FieldRights
  /**
   * How each lead filter is honoured by this source: SERVER (sent to the API),
   * LOCAL (applied by Gowasel after retrieval — extra records may be fetched),
   * or UNSUPPORTED (refused, never pretended). Missing = UNSUPPORTED.
   */
  filterSupport?: Partial<Record<FilterKey, FilterSupport>>
}

/** ENRICHMENT = honoured through a separate (possibly paid) request after the search. */
export type FilterSupport = "SERVER" | "LOCAL" | "ENRICHMENT" | "UNSUPPORTED"
export type FilterKey =
  | "minRating"
  | "minReviews"
  | "statuses"
  | "verified"
  | "excludeTerms"
  | "includeTerms"
  | "emailEnrichment"
  | "sourceUpdatedRange"
  /** Newest-review-date check (Outscraper Google Maps Reviews). */
  | "reviewRecency"
  /** Website reachability check (Gowasel's own SSRF-safe request). */
  | "websiteCheck"

/** Google-Maps-style business status, as returned by the source (null = not provided). */
export type BusinessStatus = "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY"

/**
 * Optional source attributes. Values are the SOURCE's own data — not a
 * Gowasel verification. null/undefined means "unknown", never "bad".
 */
export interface SourceAttributes {
  rating?: number | null
  reviewCount?: number | null
  businessStatus?: BusinessStatus | null
  /** The listing is claimed by its owner on the source (not a contact verification). */
  verified?: boolean | null
}

export interface RawBusiness {
  externalId: string | null
  name: string
  categories: string[]
  address: string | null
  lat: number | null
  lng: number | null
  phones: string[]
  website: string | null
  emails: string[]
  socialLinks: string[]
  permanentlyClosed?: boolean
  attributes?: SourceAttributes
}

export interface ProviderUsage {
  requests: number
  queries: number
  rawRecords: number
  detailCalls: number
  enrichmentCalls: number
  runs: number
  /** Vendor-reported billed cost for this call, when the API returns it. */
  vendorReportedCost?: number | null
}

export interface ProviderPage {
  items: RawBusiness[]
  nextCursor: string | null
  usage: ProviderUsage
  /** Records served from our own DB (cache provider). */
  cachedBusinessIds?: string[]
}

export interface CostModel {
  perRun?: number
  perQuery?: number
  perRawRecord?: number
  perDetailCall?: number
  perEnrichmentCall?: number
  fixedMinimum?: number
}

/** Immutable per-job copy of a provider's admin configuration. */
export interface ProviderRuntimeConfig {
  key: string
  adapterKey: string
  name: string
  isDemo: boolean
  permittedUses: PermittedUse[]
  rightsStatus: string
  currency: string
  costModel: CostModel
  fxRateToEgp: number
  maxRecordsPerRequest: number
  rateLimitPerMinute: number
  timeoutMs: number
  retryCount: number
  dailySpendCapEgp: number
  monthlySpendCapEgp: number
  maxSpendPerJobEgp: number
  freshnessDays: number
  requiredFields: string[]
  configVersion: number
}

export interface ProviderSearchInput {
  query: CanonicalQuery
  jobId: string
  userId: string
  /** Max records to return in this page (already bounded by budget). */
  limit: number
  cursor: string | null
  isDemoJob: boolean
}

export interface ProviderContext {
  config: ProviderRuntimeConfig
  signal: AbortSignal
  fetchImpl: typeof fetch
  getSecret: (envVar: string) => string | undefined
  /**
   * Durable per-job memo (survives worker retries/crashes). Paid async sources
   * store their vendor request id here so a retry resumes the SAME task
   * instead of submitting (and paying for) a new one.
   */
  memo?: { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void> }
}

export interface HealthResult {
  ok: boolean
  message: string
  latencyMs: number
}

export interface DiscoveryProvider {
  capabilities: ProviderCapabilities
  search(input: ProviderSearchInput, ctx: ProviderContext): Promise<ProviderPage>
  healthCheck(ctx: ProviderContext): Promise<HealthResult>
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: "AUTH" | "RATE_LIMIT" | "TIMEOUT" | "UPSTREAM" | "BAD_RESPONSE" | "CONFIG",
    readonly retryable: boolean,
  ) {
    super(message)
    this.name = "ProviderError"
  }
}

export function emptyUsage(): ProviderUsage {
  return { requests: 0, queries: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0, runs: 0 }
}
