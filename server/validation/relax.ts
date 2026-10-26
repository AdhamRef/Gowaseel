import type { SearchJob } from "@prisma/client"
import type { CanonicalQuery } from "../search/query"
import type { LeadFilters } from "../discovery/filters"

/**
 * When a campaign ends short, Gomexo never weakens a hard filter on its own.
 * It proposes one change at a time — ranked by how many records that filter
 * excluded in this run — and the customer confirms each one (which starts a
 * new campaign for the remaining count; already-received leads are never
 * charged again).
 */

export type RelaxKey =
  | "minRating" | "minReviews" | "statuses" | "verified" | "includeTerms" | "excludeTerms" | "excludeUnknown"
  | "minActivity" | "excludeUnknownStatus" | "requirePhone" | "requireWebsite"

export interface RelaxSuggestion {
  key: RelaxKey
  /** Records this filter excluded in the run (lower bound: filters are applied in order). */
  excluded: number
  /** The full request to start after the customer confirms. */
  request: Record<string, unknown>
}

/** Rejection/exclusion codes (worker metrics) → the hard filter responsible. */
const CODE_TO_KEY: Record<string, RelaxKey> = {
  "FILTER:EXCLUDED_TERM": "excludeTerms",
  "FILTER:NO_INCLUDED_TERM": "includeTerms",
  "FILTER:RATING_BELOW_MIN": "minRating",
  "FILTER:RATING_UNKNOWN": "excludeUnknown",
  "FILTER:REVIEWS_BELOW_MIN": "minReviews",
  "FILTER:REVIEWS_UNKNOWN": "excludeUnknown",
  "FILTER:STATUS_EXCLUDED": "statuses",
  "FILTER:STATUS_UNKNOWN": "excludeUnknown",
  "FILTER:NOT_VERIFIED": "verified",
  "FILTER:VERIFIED_UNKNOWN": "excludeUnknown",
  "UNQUALIFIED:PHONE_REQUIRED": "requirePhone",
  "UNQUALIFIED:WEBSITE_REQUIRED": "requireWebsite",
  ACTIVITY_BELOW_MIN: "minActivity",
  STATUS_UNKNOWN_EXCLUDED: "excludeUnknownStatus",
}

const SHORT_ENDINGS = new Set(["FILTERS_TOO_STRICT", "INSUFFICIENT_COVERAGE"])

function relaxedFilters(f: LeadFilters, key: RelaxKey): LeadFilters | null {
  const out: LeadFilters = { ...f }
  switch (key) {
    case "minRating":
      delete out.minRating
      delete out.ratingMode
      break
    case "minActivity":
      if (f.minActivity === "high") out.minActivity = "medium"
      else delete out.minActivity
      break
    case "requirePhone":
    case "requireWebsite":
      return f
    default:
      delete out[key]
  }
  return Object.keys(out).length ? out : null
}

function isActive(q: CanonicalQuery, key: RelaxKey): boolean {
  const f = q.filters ?? {}
  if (key === "requirePhone") return q.requirePhone
  if (key === "requireWebsite") return q.requireWebsite
  if (key === "minRating") return !!f.minRating && f.ratingMode !== "prefer"
  if (key === "minActivity") return !!f.minActivity && f.minActivity !== "any"
  if (key === "verified") return f.verified === "require"
  const v = f[key]
  return Array.isArray(v) ? v.length > 0 : !!v
}

export function relaxationSuggestions(
  job: Pick<SearchJob, "status" | "errorCode" | "requestedCount" | "fulfilledCount" | "filters" | "providerMetrics" | "isDemo">,
): RelaxSuggestion[] {
  if (job.isDemo || job.fulfilledCount >= job.requestedCount) return []
  if (!SHORT_ENDINGS.has(job.errorCode ?? "")) return []
  const q = job.filters as unknown as CanonicalQuery
  const m = (job.providerMetrics ?? {}) as { rejections?: Record<string, number>; exclusions?: Record<string, number> }
  const counts = new Map<RelaxKey, number>()
  for (const [code, n] of [...Object.entries(m.rejections ?? {}), ...Object.entries(m.exclusions ?? {})]) {
    const key = CODE_TO_KEY[code]
    if (key && n > 0) counts.set(key, (counts.get(key) ?? 0) + n)
  }
  const remaining = job.requestedCount - job.fulfilledCount
  return [...counts.entries()]
    .filter(([key]) => isActive(q, key))
    .sort((a, b) => b[1] - a[1])
    .map(([key, excluded]) => ({
      key,
      excluded,
      request: {
        intent: q.intent, mode: "PAID", categoryKey: q.categoryKey, categoryKeys: q.categoryKeys ?? null, keywords: q.keywords, searchTerms: q.searchTerms ?? null, governorateKey: q.governorateKey,
        cityKey: q.cityKey, districtKey: q.districtKey, requestedCount: remaining,
        requirePhone: key === "requirePhone" ? false : q.requirePhone,
        requireWebsite: key === "requireWebsite" ? false : q.requireWebsite,
        filters: relaxedFilters(q.filters ?? {}, key),
      },
    }))
}
