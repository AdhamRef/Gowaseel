import type { CostModel, ProviderUsage } from "./types"

/**
 * Vendor cost math. These are ESTIMATES computed from admin-configured
 * formulas; they never alter or stand in for actual vendor invoices.
 */

export function computeVendorCost(model: CostModel, usage: Partial<ProviderUsage>): number {
  const cost =
    (model.perRun ?? 0) * (usage.runs ?? 0) +
    (model.perQuery ?? 0) * (usage.queries ?? 0) +
    (model.perRawRecord ?? 0) * (usage.rawRecords ?? 0) +
    (model.perDetailCall ?? 0) * (usage.detailCalls ?? 0) +
    (model.perEnrichmentCall ?? 0) * (usage.enrichmentCalls ?? 0)
  const hadActivity = (usage.runs ?? 0) + (usage.queries ?? 0) + (usage.rawRecords ?? 0) > 0
  const min = hadActivity ? model.fixedMinimum ?? 0 : 0
  return round6(Math.max(cost, min))
}

export function toEgp(amountVendor: number, fxRateToEgp: number): number {
  return round6(amountVendor * fxRateToEgp)
}

/** Estimated cost of one page call of `limit` raw records. */
export function estimatePageCostEgp(model: CostModel, fx: number, limit: number, queries = 1): number {
  return toEgp(computeVendorCost(model, { runs: 1, queries, rawRecords: limit }), fx)
}

/**
 * effectiveCostPerQualifiedBusiness = (discovery + detail + enrichment + retry
 * costs) / uniqueQualifiedDeliveredBusinesses. Null when the denominator is 0
 * (shown as N/A; the spend is still recorded as a loss).
 */
export function effectiveCostPerQualified(totalCostEgp: number, uniqueQualified: number): number | null {
  if (uniqueQualified <= 0) return null
  return round6(totalCostEgp / uniqueQualified)
}

export interface MarginInput {
  packagePriceEgp: number
  packageCredits: number
  creditsPerRecord: number
  costPerQualifiedEgp: number | null
  infraCostPerRecordEgp: number
  paymentCostPct: number
}

/**
 * Contribution margin for a credit package if all credits are spent on
 * records at the observed cost. Internal metric only.
 */
export function packageMargin(i: MarginInput) {
  const records = Math.floor(i.packageCredits / Math.max(1, i.creditsPerRecord))
  const revenue = i.packagePriceEgp * (1 - i.paymentCostPct / 100)
  if (i.costPerQualifiedEgp === null) {
    return { records, revenue: round2(revenue), cost: null, margin: null, marginPct: null }
  }
  const cost = records * (i.costPerQualifiedEgp + i.infraCostPerRecordEgp)
  const margin = revenue - cost
  return {
    records,
    revenue: round2(revenue),
    cost: round2(cost),
    margin: round2(margin),
    marginPct: revenue > 0 ? round2((margin / revenue) * 100) : null,
  }
}

function round6(n: number) {
  return Math.round(n * 1e6) / 1e6
}
function round2(n: number) {
  return Math.round(n * 100) / 100
}
