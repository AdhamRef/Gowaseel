import type { FilterKey, FilterSupport } from "../providers/types"
import type { LeadFilters } from "../discovery/filters"
import { normalizeName } from "../normalize/arabic"
import { MAX_TYPES, defaultSearchTermsFor, getCategory, suggestedKeywords } from "../taxonomy/categories"
import { canonicalizeQuery, searchRequestSchema, type CanonicalQuery, type SearchRequest } from "../search/query"
import { AppError } from "../errors"
import { capabilityMatrix, usable } from "./capabilities"
import { OBJECTIVE_CRITERIA, PREFERRED_MIN_RATING, type PlanCriterion } from "./objectives"
import { MAX_PLAN_TERMS, planConfigSchema, type PlanConfig, type PlanInputs } from "./schema"

/**
 * Deterministic compiler: validated plan → internal search request.
 *
 *   untrusted config (AI or fallback) → allowlists → SearchRequest → canonical query
 *
 * The AI only proposes categories and search phrases; both are checked
 * against the taxonomy (and the customer's own words). Filters come ONLY from
 * the customer's objective, intersected with what the source supports.
 * Nothing here relaxes criteria to reach a quantity.
 */

export interface CompileOptions {
  requestedCount: number
  mode?: "PAID" | "PREVIEW"
  /** The active source's declared filter support (adapter.capabilities.filterSupport). */
  support: Partial<Record<FilterKey, FilterSupport>> | undefined
}

export interface CompiledPlan {
  request: SearchRequest
  query: CanonicalQuery
  /** Criteria actually applied (in display order). */
  criteria: PlanCriterion[]
  /** Values the compiler refused (logged server-side, never shown). */
  dropped: { categories: string[]; terms: string[]; criteria: PlanCriterion[] }
}

/** Phrases a plan may search for: every taxonomy phrase of its categories + the customer's own audience text. */
export function allowedTerms(categoryKeys: string[], customAudience: string | null | undefined): Map<string, string> {
  const out = new Map<string, string>()
  const add = (s: string | null | undefined) => {
    const t = s?.replace(/\s+/g, " ").trim()
    const n = t ? normalizeName(t) : ""
    if (t && t.length >= 2 && t.length <= 60 && n) out.set(n, t)
  }
  for (const k of categoryKeys) {
    const c = getCategory(k)
    if (!c) continue
    for (const t of [c.ar, c.en, ...c.synonyms, ...suggestedKeywords(k)]) add(t)
  }
  add(customAudience)
  return out
}

export function compilePlan(inputs: PlanInputs, rawConfig: unknown, opts: CompileOptions): CompiledPlan {
  const parsed = planConfigSchema.safeParse(rawConfig)
  const config: PlanConfig = parsed.success ? parsed.data : { categoryKeys: [], searchTerms: [], objective: inputs.objective }

  // Categories: taxonomy only; fall back to what the customer picked.
  const proposed = [...new Set(config.categoryKeys)]
  const valid = proposed.filter((k) => !!getCategory(k))
  const categories = (valid.length ? valid : inputs.categoryKeys).slice(0, MAX_TYPES)
  const droppedCategories = proposed.filter((k) => !getCategory(k))

  // Search phrases: allowlisted by normalized match, deduped, bounded.
  const allow = allowedTerms(categories, inputs.customAudience)
  const seen = new Set<string>()
  const terms: string[] = []
  const droppedTerms: string[] = []
  for (const t of config.searchTerms) {
    const n = normalizeName(t)
    const canonical = allow.get(n)
    if (!canonical) {
      droppedTerms.push(t)
      continue
    }
    if (!seen.has(n)) {
      seen.add(n)
      terms.push(canonical)
    }
  }
  const searchTerms = (terms.length ? terms : defaultSearchTermsFor(categories, inputs.customAudience)).slice(0, MAX_PLAN_TERMS)
  if (!categories.length && !searchTerms.length) throw new AppError("VALIDATION_FAILED", "الخطة محتاجة نوع نشاط أو وصف للشركات المستهدفة")

  // Filters: the customer's own objective (never the AI's) ∩ capability matrix.
  const matrix = capabilityMatrix(opts.support)
  const wanted = OBJECTIVE_CRITERIA[inputs.objective]
  const criteria = wanted.filter((c) => usable(matrix, c))
  const droppedCriteria = wanted.filter((c) => !usable(matrix, c))

  const filters: LeadFilters = {}
  if (criteria.includes("operationalOnly")) filters.statuses = ["OPERATIONAL"]
  if (criteria.includes("preferNoWebsite")) filters.preferNoWebsite = true
  if (criteria.includes("preferWebsite")) filters.preferWebsite = true
  if (criteria.includes("preferRated")) {
    filters.minRating = PREFERRED_MIN_RATING
    filters.ratingMode = "prefer"
  }
  if (criteria.includes("preferVerified")) filters.verified = "prefer"

  const request = searchRequestSchema.parse({
    intent: "BUSINESS",
    mode: opts.mode ?? "PAID",
    categoryKey: categories[0] ?? null,
    categoryKeys: categories.length > 1 ? categories : null,
    keywords: categories.length ? null : inputs.customAudience,
    searchTerms,
    governorateKey: inputs.governorateKey,
    cityKey: inputs.cityKey ?? null,
    requestedCount: opts.requestedCount,
    requirePhone: criteria.includes("requirePhone"),
    requireWebsite: false,
    filters: Object.keys(filters).length ? filters : null,
  })
  return {
    request,
    query: canonicalizeQuery(request),
    criteria,
    dropped: { categories: droppedCategories, terms: droppedTerms, criteria: droppedCriteria },
  }
}
