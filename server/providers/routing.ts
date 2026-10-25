import type { ProviderRoutingPolicy, SourceProvider } from "@prisma/client"
import { prisma } from "../db"
import { demoCampaignsArePaid, env } from "../env"
import { AppError } from "../errors"
import type { CanonicalQuery } from "../search/query"
import { credentialsReady, getAdapter } from "./registry"
import { isRetiredAdapter } from "./sources"
import { estimatePageCostEgp } from "./cost"
import { effectiveQuota, isFreeMode } from "./freeTier"
import type { CostModel, PermittedUse, ProviderRuntimeConfig } from "./types"

export const DEFAULT_POLICY_KEY = "default"

export interface ProviderSnapshot {
  policy: {
    key: string
    version: number
    mode: string
    useCacheFirst: boolean
    targetGrossMarginPct: number
  }
  chain: ProviderRuntimeConfig[]
  isDemo: boolean
  demoChargesCredits: boolean
  createdAt: string
}

export function toRuntimeConfig(p: SourceProvider): ProviderRuntimeConfig {
  return {
    key: p.key,
    adapterKey: p.adapterKey,
    name: p.name,
    isDemo: p.isDemo,
    permittedUses: p.permittedUses as PermittedUse[],
    rightsStatus: p.rightsStatus,
    currency: p.currency,
    costModel: (p.costModel ?? {}) as CostModel,
    fxRateToEgp: p.fxRateToEgp,
    maxRecordsPerRequest: p.maxRecordsPerRequest,
    rateLimitPerMinute: p.rateLimitPerMinute,
    timeoutMs: p.timeoutMs,
    retryCount: p.retryCount,
    dailySpendCapEgp: p.dailySpendCapEgp,
    monthlySpendCapEgp: p.monthlySpendCapEgp,
    maxSpendPerJobEgp: p.maxSpendPerJobEgp,
    freshnessDays: p.freshnessDays,
    requiredFields: p.requiredFields,
    configVersion: p.configVersion,
  }
}

export interface EligibilityResult {
  eligible: boolean
  reasons: string[]
}

/** Why a provider can or cannot serve new jobs (shown in admin console). */
export function checkEligibility(p: SourceProvider, query?: CanonicalQuery, now = new Date()): EligibilityResult {
  const reasons: string[] = []
  if (isRetiredAdapter(p.adapterKey)) return { eligible: false, reasons: ["PROVIDER_RETIRED"] }
  const adapter = getAdapter(p.adapterKey)
  if (!adapter) reasons.push("ADAPTER_NOT_INSTALLED")
  if (!p.enabled) reasons.push("DISABLED")
  if (!p.isDemo && p.adapterKey !== "local_cache") {
    if (p.rightsStatus === "UNREVIEWED" || p.rightsStatus === "BLOCKED") reasons.push(`RIGHTS_${p.rightsStatus}`)
  }
  if (adapter && !credentialsReady(adapter)) reasons.push("CREDENTIALS_MISSING")
  if (p.circuitState === "OPEN" && p.circuitOpenedUntil && p.circuitOpenedUntil > now) reasons.push("CIRCUIT_OPEN")
  if (!p.permittedUses.includes("DISPLAY")) reasons.push("NO_DISPLAY_PERMISSION")
  if (query) {
    if (p.supportedIntents.length && !p.supportedIntents.includes(query.intent)) reasons.push("INTENT_UNSUPPORTED")
    if (p.supportedCategories.length && !p.supportedCategories.includes("*") && query.categoryKey && !p.supportedCategories.includes(query.categoryKey)) {
      reasons.push("CATEGORY_UNSUPPORTED")
    }
    if (p.supportedRegions.length && !p.supportedRegions.includes("EG") && !p.supportedRegions.includes(query.governorateKey)) {
      reasons.push("REGION_UNSUPPORTED")
    }
  }
  const costModel = (p.costModel ?? {}) as CostModel
  const external = !p.isDemo && p.adapterKey !== "local_cache"
  const paid = estimatePageCostEgp(costModel, p.fxRateToEgp, p.maxRecordsPerRequest) > 0
  // Free mode (FREE / FREE_TIER adapter, no price set): the worker enforces the
  // vendor free quota before every call, so no money can be spent.
  const freeMode = isFreeMode(adapter, costModel, p.fxRateToEgp, p.maxRecordsPerRequest)
  if (freeMode && adapter?.capabilities.pricing.model === "FREE_TIER" && !effectiveQuota(adapter, p.key)) reasons.push("FREE_QUOTA_NOT_DEFINED")
  // An external PAID vendor with a zero cost formula would bypass budget ceilings.
  if (external && !paid && !freeMode) reasons.push("COST_MODEL_NOT_SET")
  // Hard ceilings are mandatory for anything that costs money.
  if (!freeMode && (external || paid) && (p.dailySpendCapEgp <= 0 || p.monthlySpendCapEgp <= 0 || p.maxSpendPerJobEgp <= 0)) {
    reasons.push("SPEND_CAPS_NOT_SET")
  }
  return { eligible: reasons.length === 0, reasons }
}

export interface ProviderStats {
  qualifiedYield: number | null // unique qualified / raw
  costPerQualifiedEgp: number | null
}

/** Observed stats from the last 30 days of cost events. */
export async function observedStats(providerKey: string): Promise<ProviderStats> {
  const since = new Date(Date.now() - 30 * 86400_000)
  const agg = await prisma.providerCostEvent.aggregate({
    where: { providerKey, kind: "USAGE", createdAt: { gte: since } },
    _sum: { rawCount: true, uniqueQualifiedCount: true, costEgp: true },
  })
  const raw = agg._sum.rawCount ?? 0
  const q = agg._sum.uniqueQualifiedCount ?? 0
  return {
    qualifiedYield: raw > 0 ? q / raw : null,
    costPerQualifiedEgp: q > 0 ? (agg._sum.costEgp ?? 0) / q : null,
  }
}

/** Expected EGP cost per qualified record: observed, else configured estimate at 50% yield. */
export function expectedCostPerQualified(p: SourceProvider, stats: ProviderStats): number {
  if (stats.costPerQualifiedEgp !== null) return stats.costPerQualifiedEgp
  const perPage = estimatePageCostEgp((p.costModel ?? {}) as CostModel, p.fxRateToEgp, p.maxRecordsPerRequest)
  const yieldGuess = stats.qualifiedYield ?? 0.5
  return perPage / Math.max(1, p.maxRecordsPerRequest * yieldGuess)
}

export async function getActivePolicy(): Promise<ProviderRoutingPolicy> {
  const existing = await prisma.providerRoutingPolicy.findUnique({ where: { key: DEFAULT_POLICY_KEY } })
  if (existing) return existing
  return prisma.providerRoutingPolicy.upsert({
    where: { key: DEFAULT_POLICY_KEY },
    create: { key: DEFAULT_POLICY_KEY, mode: "MANUAL_PRIMARY", primaryProviderKey: env().SOURCE_PROVIDER, fallbackChain: [] },
    update: {},
  })
}

export function orderByMode(
  mode: string,
  providers: { p: SourceProvider; stats: ProviderStats }[],
  policy: Pick<ProviderRoutingPolicy, "primaryProviderKey" | "fallbackChain">,
) {
  const byKey = new Map(providers.map((x) => [x.p.key, x]))
  if (mode === "MANUAL_PRIMARY") {
    const keys = [policy.primaryProviderKey, ...policy.fallbackChain].filter((k): k is string => !!k)
    return [...new Set(keys)].map((k) => byKey.get(k)).filter((x): x is NonNullable<typeof x> => !!x)
  }
  const list = [...providers]
  if (mode === "CHEAPEST_ELIGIBLE") {
    list.sort((a, b) => expectedCostPerQualified(a.p, a.stats) - expectedCostPerQualified(b.p, b.stats) || a.p.priority - b.p.priority)
  } else if (mode === "QUALITY_FIRST") {
    list.sort((a, b) => (b.stats.qualifiedYield ?? 0) - (a.stats.qualifiedYield ?? 0) || a.p.priority - b.p.priority)
  } else {
    // AUTO_BALANCED: yield per EGP, tie-broken by admin priority.
    const score = (x: { p: SourceProvider; stats: ProviderStats }) => (x.stats.qualifiedYield ?? 0.5) / Math.max(0.0001, expectedCostPerQualified(x.p, x.stats))
    list.sort((a, b) => score(b) - score(a) || a.p.priority - b.p.priority)
  }
  return list
}

/** The policy's named primary if it is eligible, else null (no fallback, in every routing mode). */
export function selectPrimary(eligible: SourceProvider[], policy: Pick<ProviderRoutingPolicy, "primaryProviderKey">): SourceProvider | null {
  return eligible.find((p) => p.key === policy.primaryProviderKey) ?? null
}

/**
 * Build the immutable provider snapshot for a NEW job:
 * cache/licensed DB first (if allowed) → the ONE chosen eligible provider.
 * There are no fallbacks: if the primary can't serve, the job is refused
 * with a clear error instead of silently switching sources.
 */
export async function buildProviderSnapshot(query: CanonicalQuery): Promise<ProviderSnapshot> {
  const policy = await getActivePolicy()
  if (policy.killSwitch) throw new AppError("KILL_SWITCH", "البحث متوقف مؤقتًا من الإدارة. جرّب بعد شوية.")

  const all = await prisma.sourceProvider.findMany({ orderBy: { priority: "asc" } })
  const eligible = all.filter((p) => p.adapterKey !== "local_cache" && checkEligibility(p, query).eligible)
  // Exactly the provider the policy names — never a fallback, never an auto-picked (e.g. free demo) source.
  const primary = selectPrimary(eligible, policy)
  if (!primary) {
    throw new AppError("PROVIDER_UNAVAILABLE", "مصدر البيانات (Outscraper) مش متاح دلوقتي — جرّب بعد شوية، ولو المشكلة استمرت كلّمنا.")
  }
  const isDemo = primary.isDemo
  const chainProviders = [primary]

  const cache = all.find((p) => p.adapterKey === "local_cache")
  const chain: ProviderRuntimeConfig[] = []
  if (policy.useCacheFirst && cache && checkEligibility(cache, query).eligible) chain.push(toRuntimeConfig(cache))
  chain.push(...chainProviders.map(toRuntimeConfig))

  const demoChargesCredits = isDemo && demoCampaignsArePaid()
  return {
    policy: { key: policy.key, version: policy.version, mode: policy.mode, useCacheFirst: policy.useCacheFirst, targetGrossMarginPct: policy.targetGrossMarginPct },
    chain,
    isDemo,
    demoChargesCredits,
    createdAt: new Date().toISOString(),
  }
}
