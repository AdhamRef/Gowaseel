import type { FilterKey, FilterSupport } from "../providers/types"
import type { PlanCriterion } from "./objectives"

/**
 * What the active data source can actually do, from the plan's point of view:
 *  - DIRECT:      the source applies it in the request itself
 *  - POST_FETCH:  Gomexo applies it to returned records (may need more records)
 *  - UNSUPPORTED: not possible with the active source
 *  - PAID_EXTRA:  only through a separate, possibly billable request
 * Plans only ever use DIRECT / POST_FETCH criteria. PAID_EXTRA is never chosen.
 */
export type CapabilityLevel = "DIRECT" | "POST_FETCH" | "UNSUPPORTED" | "PAID_EXTRA"

/** Criteria that exist in the spec but no plan may use (listed so the matrix is explicit). */
export type ExcludedCriterion = "maxRating" | "maxReviews" | "reviewRecency" | "websiteCheck" | "emailEnrichment"

export type CapabilityMatrix = Record<PlanCriterion | ExcludedCriterion, CapabilityLevel>

type Support = Partial<Record<FilterKey, FilterSupport>> | undefined

function level(s: FilterSupport | undefined): CapabilityLevel {
  if (s === "SERVER") return "DIRECT"
  if (s === "LOCAL") return "POST_FETCH"
  if (s === "ENRICHMENT") return "PAID_EXTRA"
  return "UNSUPPORTED"
}

/** Build the matrix from the source adapter's declared filter support (server/providers/types.ts). */
export function capabilityMatrix(support: Support): CapabilityMatrix {
  return {
    // Qualification and ordering run on every returned record; they only need fields every source returns.
    requirePhone: "POST_FETCH",
    preferNoWebsite: "POST_FETCH",
    preferWebsite: "POST_FETCH",
    operationalOnly: level(support?.statuses),
    preferRated: level(support?.minRating),
    preferVerified: level(support?.verified),
    // Not modelled by the lead filters: never offered.
    maxRating: "UNSUPPORTED",
    maxReviews: "UNSUPPORTED",
    reviewRecency: level(support?.reviewRecency) === "PAID_EXTRA" ? "PAID_EXTRA" : "UNSUPPORTED",
    websiteCheck: level(support?.websiteCheck) === "PAID_EXTRA" ? "PAID_EXTRA" : "UNSUPPORTED",
    emailEnrichment: level(support?.emailEnrichment) === "PAID_EXTRA" ? "PAID_EXTRA" : "UNSUPPORTED",
  }
}

export function usable(m: CapabilityMatrix, c: PlanCriterion): boolean {
  return m[c] === "DIRECT" || m[c] === "POST_FETCH"
}
