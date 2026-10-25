import { prisma } from "../db"
import type { SearchConfig } from "../config/defaults"
import { checkBudget } from "../providers/budget"
import { computeVendorCost, toEgp } from "../providers/cost"
import type { ProviderRuntimeConfig } from "../providers/types"
import { REVIEWS_COST_NOTE, reviewsPerPlace } from "../providers/adapters/outscraperReviews"
import { checkWebsite, type WebsiteCheck } from "./website"

/**
 * Cost guards for paid validation evidence (review recency). Review checks
 * are recorded as their own cost events (note = REVIEWS_COST_NOTE):
 *   detailCalls     = places checked (the per-job cap counts these)
 *   enrichmentCalls = estimated billed reviews (free allowance + price apply)
 *   rawCount        = 0, so they never eat the places allowance.
 */

function startOfUtcMonth(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
}

export interface ReviewAllowance {
  places: number
  reason: string | null
  projectedCostEgp: number
}

/** How many places may be review-checked now (0 = skip, with the reason). */
export async function reviewAllowance(args: {
  config: ProviderRuntimeConfig
  cfg: SearchConfig
  jobId: string
  wanted: number
  jobSpentEgp: number
  globalDailyCapEgp: number
}): Promise<ReviewAllowance> {
  const { config, cfg, jobId } = args
  const perPlace = reviewsPerPlace(cfg.reviewsPerCheck)
  const usedInJob = await prisma.providerCostEvent.aggregate({
    where: { searchJobId: jobId, providerKey: config.key, note: REVIEWS_COST_NOTE },
    _sum: { detailCalls: true },
  })
  let places = Math.min(args.wanted, Math.max(0, cfg.reviewMaxChecksPerJob - (usedInJob._sum.detailCalls ?? 0)))
  if (places <= 0) return { places: 0, reason: "JOB_REVIEW_CAP", projectedCostEgp: 0 }

  const unitPrice = config.costModel.perEnrichmentCall ?? 0
  if (unitPrice <= 0) {
    // Free mode: stay inside the configured share of the vendor's free review allowance.
    const month = await prisma.providerCostEvent.aggregate({
      where: { providerKey: config.key, note: REVIEWS_COST_NOTE, createdAt: { gte: startOfUtcMonth() } },
      _sum: { enrichmentCalls: true },
    })
    const left = cfg.reviewFreeQuotaPerMonth - (month._sum.enrichmentCalls ?? 0)
    places = Math.min(places, Math.floor(Math.max(0, left) / perPlace))
    return places > 0 ? { places, reason: null, projectedCostEgp: 0 } : { places: 0, reason: "REVIEW_FREE_QUOTA_EXHAUSTED", projectedCostEgp: 0 }
  }
  const projectedCostEgp = toEgp(computeVendorCost(config.costModel, { enrichmentCalls: places * perPlace }), config.fxRateToEgp)
  const budget = await checkBudget({ config, projectedCostEgp, jobSpentEgp: args.jobSpentEgp, globalDailyCapEgp: args.globalDailyCapEgp })
  return budget.allowed ? { places, reason: null, projectedCostEgp } : { places: 0, reason: budget.reason ?? "BUDGET", projectedCostEgp }
}

export async function recordReviewUsage(args: {
  config: ProviderRuntimeConfig
  jobId: string
  places: number
  requests: number
  billedReviews: number
  latencyMs: number
  error?: string
}): Promise<number> {
  const { config } = args
  const costVendor = args.error ? 0 : computeVendorCost(config.costModel, { enrichmentCalls: args.billedReviews })
  const costEgp = toEgp(costVendor, config.fxRateToEgp)
  await prisma.providerCostEvent.create({
    data: {
      providerKey: config.key, kind: "USAGE", searchJobId: args.jobId, requestCount: Math.max(1, args.requests), rawCount: 0,
      detailCalls: args.places, enrichmentCalls: args.error ? 0 : args.billedReviews, errorCount: args.error ? 1 : 0,
      costVendor, currency: config.currency, fxRateToEgp: config.fxRateToEgp, costEgp, latencyMs: args.latencyMs,
      configVersion: config.configVersion, note: REVIEWS_COST_NOTE,
    },
  })
  return costEgp
}

/** Bounded-concurrency website checks (each one is itself time/size bounded). */
export async function runWebsiteChecks(
  urls: string[],
  check: (url: string) => Promise<WebsiteCheck> = (u) => checkWebsite(u),
  concurrency = 4,
): Promise<Map<string, WebsiteCheck>> {
  const out = new Map<string, WebsiteCheck>()
  const queue = [...new Set(urls)]
  const worker = async () => {
    for (let u = queue.shift(); u !== undefined; u = queue.shift()) {
      try {
        out.set(u, await check(u))
      } catch {
        out.set(u, { status: "INCONCLUSIVE", detail: "CHECK_ERROR", checkedAt: new Date().toISOString() })
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker))
  return out
}
