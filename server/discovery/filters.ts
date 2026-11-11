import { z } from "zod"
import { normalizeName } from "../normalize/arabic"
import type { BusinessStatus, FilterKey, FilterSupport, SourceAttributes } from "../providers/types"

/**
 * Lead filters (campaign "advanced filters").
 *
 * Semantics — kept deliberately honest:
 *  - HARD filters exclude a business only when the source says it fails
 *    (e.g. rating 3.2 < min 4). Missing data is UNKNOWN, not bad: it passes
 *    unless the customer ticks `excludeUnknown`.
 *  - PREFERENCES never exclude anything; they only order each fetched page.
 *  - Source data is not verification: a rating/review count is not proof of
 *    activity, a valid phone format is not a working phone, and a website URL
 *    is not proof the business operates.
 */

export const STATUSES = ["OPERATIONAL", "CLOSED_TEMPORARILY", "CLOSED_PERMANENTLY"] as const satisfies readonly BusinessStatus[]

const terms = z
  .array(z.string().trim().min(2).max(60))
  .max(20)
  .optional()
  .transform((a) => (a?.length ? [...new Set(a.map((s) => s.trim()))] : undefined))

export const leadFiltersSchema = z
  .object({
    /** HARD unless `ratingMode: "prefer"`. */
    minRating: z.number().min(1).max(5).nullable().optional(),
    ratingMode: z.enum(["require", "prefer"]).optional(),
    /** HARD. Review count says how often a place was reviewed — not whether it is active. */
    minReviews: z.number().int().min(1).max(100_000).nullable().optional(),
    /** HARD. Allowed source statuses (permanently closed is never delivered). */
    statuses: z.array(z.enum(["OPERATIONAL", "CLOSED_TEMPORARILY"])).min(1).max(2).optional(),
    /** Owner-claimed listing on the source. */
    verified: z.enum(["any", "prefer", "require"]).optional(),
    /** PREFERENCE: rank businesses with a website first (the hard version is requireWebsite). */
    preferWebsite: z.boolean().optional(),
    /**
     * PREFERENCE: rank businesses with NO listed website first (e.g. a web agency).
     * Ordering only: a missing listing is not proof the business has no website.
     * Ignored when preferWebsite is also set.
     */
    preferNoWebsite: z.boolean().optional(),
    /** HARD: drop businesses whose name/categories contain any of these. */
    excludeTerms: terms,
    /** HARD: keep only businesses whose name/categories contain one of these. */
    includeTerms: terms,
    /** Treat unknown values as failing the hard filters above. */
    excludeUnknown: z.boolean().optional(),
    /**
     * Lead validation (server/validation): temporarily closed businesses are
     * excluded by default; this is the customer's explicit override.
     */
    includeTemporarilyClosed: z.boolean().optional(),
    /**
     * Minimum activity confidence. "any" (default) delivers uncertain leads in
     * a lower-confidence group instead of dropping them.
     */
    minActivity: z.enum(["any", "medium", "high"]).optional(),
    /** HARD: drop businesses whose source status is unknown ("operational only"). */
    excludeUnknownStatus: z.boolean().optional(),
    /** Research depth: newest-review-date check for leads with unclear status (separate request). */
    checkReviewRecency: z.boolean().optional(),
    /** Research depth: check that listed websites open (separate request). */
    checkWebsites: z.boolean().optional(),
  })
  .strict()

export type LeadFilters = z.infer<typeof leadFiltersSchema>

/** Canonical form (drops defaults so equal intents hash equally). */
export function canonicalFilters(f: LeadFilters | null | undefined): LeadFilters | null {
  if (!f) return null
  const out: LeadFilters = {}
  if (f.minRating) {
    out.minRating = Math.round(f.minRating * 10) / 10
    if (f.ratingMode === "prefer") out.ratingMode = "prefer"
  }
  if (f.minReviews) out.minReviews = f.minReviews
  if (f.statuses && !(f.statuses.includes("OPERATIONAL") && f.statuses.includes("CLOSED_TEMPORARILY"))) out.statuses = [...f.statuses].sort()
  if (f.verified && f.verified !== "any") out.verified = f.verified
  if (f.preferWebsite) out.preferWebsite = true
  else if (f.preferNoWebsite) out.preferNoWebsite = true
  if (f.excludeTerms?.length) out.excludeTerms = [...f.excludeTerms].sort()
  if (f.includeTerms?.length) out.includeTerms = [...f.includeTerms].sort()
  if (f.excludeUnknown && hasHardAttributeFilter(out)) out.excludeUnknown = true
  if (f.includeTemporarilyClosed) out.includeTemporarilyClosed = true
  if (f.minActivity && f.minActivity !== "any") out.minActivity = f.minActivity
  if (f.excludeUnknownStatus) out.excludeUnknownStatus = true
  if (f.checkReviewRecency) out.checkReviewRecency = true
  if (f.checkWebsites) out.checkWebsites = true
  return Object.keys(out).length ? out : null
}

/** Filters that need source attributes (rating/reviews/status/verified) to be judged. */
export function hasHardAttributeFilter(f: LeadFilters | null | undefined): boolean {
  return !!f && ((!!f.minRating && f.ratingMode !== "prefer") || !!f.minReviews || !!f.statuses || f.verified === "require")
}

/** Any filter applied by Gomexo after retrieval (may need extra source records). */
export function hasLocalPostFilter(f: LeadFilters | null | undefined): boolean {
  return hasHardAttributeFilter(f) || !!f?.excludeTerms?.length || !!f?.includeTerms?.length || (!!f?.minActivity && f.minActivity !== "any") || !!f?.excludeUnknownStatus
}

/** Which filter keys a request uses (to check them against the source's support). */
export function usedFilterKeys(f: LeadFilters | null | undefined): FilterKey[] {
  if (!f) return []
  const keys: FilterKey[] = []
  if (f.minRating) keys.push("minRating")
  if (f.minReviews) keys.push("minReviews")
  if (f.statuses) keys.push("statuses")
  if (f.verified && f.verified !== "any") keys.push("verified")
  if (f.excludeTerms?.length) keys.push("excludeTerms")
  if (f.includeTerms?.length) keys.push("includeTerms")
  // "Operational only" needs the source's status field.
  if (f.excludeUnknownStatus && !keys.includes("statuses")) keys.push("statuses")
  if (f.checkReviewRecency) keys.push("reviewRecency")
  if (f.checkWebsites) keys.push("websiteCheck")
  return keys
}

/** Filter keys the source can't honour (requests using them are refused, not silently ignored). */
export function unsupportedFilters(f: LeadFilters | null | undefined, support: Partial<Record<FilterKey, FilterSupport>> | undefined): FilterKey[] {
  return usedFilterKeys(f).filter((k) => !support?.[k] || support[k] === "UNSUPPORTED")
}

export interface FilterSubject {
  displayName: string
  rawCategories: string[]
  attributes?: SourceAttributes | null
}

export type FilterOutcome = { pass: true } | { pass: false; reason: string }

export function containsAny(haystack: string[], needles: string[]) {
  const hay = haystack.map((h) => normalizeName(h)).filter(Boolean)
  return needles.some((n) => {
    const nn = normalizeName(n)
    return !!nn && hay.some((h) => h.includes(nn))
  })
}

/** HARD filters. Unknown values pass unless `excludeUnknown`. */
export function applyLeadFilters(b: FilterSubject, f: LeadFilters | null | undefined): FilterOutcome {
  if (!f) return { pass: true }
  const text = [b.displayName, ...b.rawCategories]
  if (f.excludeTerms?.length && containsAny(text, f.excludeTerms)) return { pass: false, reason: "EXCLUDED_TERM" }
  if (f.includeTerms?.length && !containsAny(text, f.includeTerms)) return { pass: false, reason: "NO_INCLUDED_TERM" }

  const a = b.attributes ?? {}
  const strict = !!f.excludeUnknown
  if (f.minRating && f.ratingMode !== "prefer") {
    if (a.rating == null) {
      if (strict) return { pass: false, reason: "RATING_UNKNOWN" }
    } else if (a.rating < f.minRating) return { pass: false, reason: "RATING_BELOW_MIN" }
  }
  if (f.minReviews) {
    if (a.reviewCount == null) {
      if (strict) return { pass: false, reason: "REVIEWS_UNKNOWN" }
    } else if (a.reviewCount < f.minReviews) return { pass: false, reason: "REVIEWS_BELOW_MIN" }
  }
  if (f.statuses) {
    if (a.businessStatus == null) {
      if (strict) return { pass: false, reason: "STATUS_UNKNOWN" }
    } else if (!(f.statuses as string[]).includes(a.businessStatus)) return { pass: false, reason: "STATUS_EXCLUDED" }
  }
  if (f.verified === "require") {
    if (a.verified == null) {
      if (strict) return { pass: false, reason: "VERIFIED_UNKNOWN" }
    } else if (!a.verified) return { pass: false, reason: "NOT_VERIFIED" }
  }
  return { pass: true }
}

/** PREFERENCES → a ranking score (higher first). Never excludes. */
export function preferenceScore(b: FilterSubject & { website: string | null }, f: LeadFilters | null | undefined): number {
  if (!f) return 0
  const a = b.attributes ?? {}
  let s = 0
  if (f.preferWebsite && b.website) s += 2
  else if (!f.preferWebsite && f.preferNoWebsite && !b.website) s += 2
  if (f.verified === "prefer" && a.verified) s += 1
  if (f.minRating && f.ratingMode === "prefer" && a.rating != null && a.rating >= f.minRating) s += 1
  return s
}
