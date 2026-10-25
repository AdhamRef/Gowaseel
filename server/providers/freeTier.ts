import { prisma } from "../db"
import { estimatePageCostEgp } from "./cost"
import type { CostModel, DiscoveryProvider, FreeQuota } from "./types"

/**
 * "Free mode": a FREE or FREE_TIER adapter with no cost model configured.
 *
 * In free mode the provider is allowed to run without spend caps, because
 * Gowasel itself guarantees it never leaves the vendor's free allowance:
 * before every call the worker checks the recorded usage against the
 * provider's free quota and stops (falling back to the next source) when
 * the next call could exceed it. Configuring a price in /admin/provider-costs
 * switches the provider to paid mode, where the normal spend caps apply.
 */
export function isFreeMode(adapter: DiscoveryProvider | null | undefined, costModel: CostModel, fxRateToEgp = 1, maxRecords = 1): boolean {
  if (!adapter) return false
  const model = adapter.capabilities.pricing?.model
  if (model !== "FREE" && model !== "FREE_TIER") return false
  return estimatePageCostEgp(costModel, fxRateToEgp, maxRecords) <= 0
}

function envInt(name: string): number | undefined {
  const raw = process.env[name]
  if (raw === undefined || raw.trim() === "") return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined
}

/**
 * The quota enforced for a provider in free mode: the adapter default,
 * overridable per deployment with PROVIDER_QUOTA_<KEY>_PER_DAY/_PER_MONTH
 * (e.g. a self-hosted Overpass server can lift the public-server limit).
 * FREE_TIER adapters without any quota are treated as "no free usage".
 */
export function effectiveQuota(adapter: DiscoveryProvider, providerKey: string): FreeQuota | null {
  const base = adapter.capabilities.pricing?.freeQuota
  const prefix = `PROVIDER_QUOTA_${providerKey.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`
  const perDay = envInt(`${prefix}_PER_DAY`) ?? base?.perDay
  const perMonth = envInt(`${prefix}_PER_MONTH`) ?? base?.perMonth
  if (!base && perDay === undefined && perMonth === undefined) return null
  return { unit: base?.unit ?? "requests", perDay, perMonth }
}

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}
function startOfUtcMonth(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
}

async function usedSince(providerKey: string, unit: FreeQuota["unit"], since: Date): Promise<number> {
  const agg = await prisma.providerCostEvent.aggregate({
    where: { providerKey, kind: { in: ["USAGE", "BENCHMARK"] }, createdAt: { gte: since } },
    _sum: { requestCount: true, rawCount: true },
  })
  return unit === "records" ? agg._sum.rawCount ?? 0 : agg._sum.requestCount ?? 0
}

export interface QuotaUsage {
  quota: FreeQuota | null
  usedToday: number
  usedMonth: number
}

export async function quotaUsage(adapter: DiscoveryProvider, providerKey: string): Promise<QuotaUsage> {
  const quota = effectiveQuota(adapter, providerKey)
  if (!quota) return { quota: null, usedToday: 0, usedMonth: 0 }
  const [usedToday, usedMonth] = await Promise.all([usedSince(providerKey, quota.unit, startOfUtcDay()), usedSince(providerKey, quota.unit, startOfUtcMonth())])
  return { quota, usedToday, usedMonth }
}

/** Pure decision used by the worker (and unit tests). */
export function quotaDecision(
  quota: FreeQuota | null,
  pricingModel: string | undefined,
  used: { today: number; month: number },
  next: { requests: number; records: number },
): { allowed: boolean; reason: string | null } {
  if (pricingModel === "FREE" && !quota) return { allowed: true, reason: null }
  if (!quota || (quota.perDay === undefined && quota.perMonth === undefined)) return { allowed: false, reason: "FREE_QUOTA_NOT_DEFINED" }
  const need = quota.unit === "records" ? next.records : next.requests
  if (quota.perDay !== undefined && used.today + need > quota.perDay) return { allowed: false, reason: "FREE_QUOTA_DAILY" }
  if (quota.perMonth !== undefined && used.month + need > quota.perMonth) return { allowed: false, reason: "FREE_QUOTA_MONTHLY" }
  return { allowed: true, reason: null }
}

/** Requests one page of `limit` records may cost (adapter-declared upper bound, default 1). */
export function pageRequests(adapter: DiscoveryProvider, limit: number): number {
  return Math.max(1, Math.ceil(adapter.capabilities.pricing.requestsPerPage?.(limit) ?? 1))
}

/** For request-based quotas: how many requests are left today/this month (null = unlimited). */
export function requestsRemaining(quota: FreeQuota | null, used: { today: number; month: number }): number | null {
  if (!quota || quota.unit !== "requests") return null
  const left = [quota.perDay !== undefined ? quota.perDay - used.today : Infinity, quota.perMonth !== undefined ? quota.perMonth - used.month : Infinity]
  const n = Math.min(...left)
  return Number.isFinite(n) ? Math.max(0, n) : null
}

/** Largest page limit whose request cost fits in `left` requests (0 when none fits). */
export function fitLimitToRequests(adapter: DiscoveryProvider, limit: number, left: number): number {
  let l = limit
  while (l > 0 && pageRequests(adapter, l) > left) l--
  return l
}

/** Free previews may use at most this share of a free allowance; the rest is kept for paying customers. */
export const TRIAL_QUOTA_SHARE = 0.5

export function trialShareOf(quota: FreeQuota): FreeQuota {
  return {
    unit: quota.unit,
    ...(quota.perDay !== undefined ? { perDay: Math.floor(quota.perDay * TRIAL_QUOTA_SHARE) } : {}),
    ...(quota.perMonth !== undefined ? { perMonth: Math.floor(quota.perMonth * TRIAL_QUOTA_SHARE) } : {}),
  }
}

/** For record-based quotas: how many records the next call may still request (null = unlimited). */
export function recordsRemaining(quota: FreeQuota | null, used: { today: number; month: number }): number | null {
  if (!quota || quota.unit !== "records") return null
  const left = [quota.perDay !== undefined ? quota.perDay - used.today : Infinity, quota.perMonth !== undefined ? quota.perMonth - used.month : Infinity]
  const n = Math.min(...left)
  return Number.isFinite(n) ? Math.max(0, n) : null
}

/**
 * Check the free allowance before a provider call in free mode. `records`
 * is the page limit (worst case the vendor bills that many results).
 */
export async function checkFreeQuota(adapter: DiscoveryProvider, providerKey: string, next: { requests: number; records: number }) {
  const usage = await quotaUsage(adapter, providerKey)
  return { ...quotaDecision(usage.quota, adapter.capabilities.pricing?.model, { today: usage.usedToday, month: usage.usedMonth }, next), ...usage }
}
