import { createHash } from "crypto"
import { z } from "zod"
import { normalizeName } from "../normalize/arabic"
import { MAX_TYPES, getCategory, resolveCategory } from "../taxonomy/categories"
import { getCity, getDistrict, getGovernorate } from "../taxonomy/geo"
import { AppError } from "../errors"
import { canonicalFilters, leadFiltersSchema, type LeadFilters } from "../discovery/filters"

export const MAX_SEARCH_TERMS = 15

export const searchRequestSchema = z.object({
  intent: z.enum(["INDIVIDUAL", "BUSINESS"]),
  mode: z.enum(["PAID", "PREVIEW"]).default("PAID"),
  categoryKey: z.string().max(64).optional().nullable(),
  /** Several business types in one campaign (the first is the main one). */
  categoryKeys: z.array(z.string().max(64)).max(MAX_TYPES).optional().nullable(),
  keywords: z.string().trim().max(120).optional().nullable(),
  /** Google Maps search phrases, tried in order (each is its own search). */
  searchTerms: z.array(z.string().trim().min(2).max(60)).max(MAX_SEARCH_TERMS).optional().nullable(),
  governorateKey: z.string().max(64),
  cityKey: z.string().max(64).optional().nullable(),
  districtKey: z.string().max(64).optional().nullable(),
  requestedCount: z.coerce.number().int().min(1).max(5000),
  requirePhone: z.boolean().optional().default(false),
  requireWebsite: z.boolean().optional().default(false),
  /** Advanced lead filters (see server/discovery/filters.ts for hard vs preference semantics). */
  filters: leadFiltersSchema.nullable().optional(),
})

export type SearchRequest = z.infer<typeof searchRequestSchema>

export interface CanonicalQuery {
  intent: "INDIVIDUAL" | "BUSINESS"
  categoryKey: string | null
  /** All targeted types, main one first — only set when there are 2+ (absent = just categoryKey). */
  categoryKeys?: string[] | null
  keywords: string | null
  keywordsNormalized: string | null
  /** Search phrases in the order they are tried; absent on older jobs (null = provider default). */
  searchTerms?: string[] | null
  governorateKey: string
  cityKey: string | null
  districtKey: string | null
  requirePhone: boolean
  requireWebsite: boolean
  /** Canonical advanced filters (null = none). Absent on jobs created before filters existed. */
  filters?: LeadFilters | null
}

/**
 * Validate against the taxonomy and produce a canonical query. Unknown geo
 * keys are rejected (no silent widening of the search area).
 */
export function canonicalizeQuery(input: SearchRequest): CanonicalQuery {
  const gov = getGovernorate(input.governorateKey)
  if (!gov) throw new AppError("VALIDATION_FAILED", "المحافظة غير معروفة")
  let cityKey = input.cityKey || null
  if (cityKey && !getCity(gov.key, cityKey)) throw new AppError("VALIDATION_FAILED", "المدينة غير معروفة")
  const districtKey = input.districtKey || null
  if (districtKey) {
    if (!cityKey) throw new AppError("VALIDATION_FAILED", "اختار المدينة قبل الحي")
    if (!getDistrict(gov.key, cityKey, districtKey)) throw new AppError("VALIDATION_FAILED", "الحي غير معروف")
  }
  let categoryKey = input.categoryKey || null
  if (categoryKey && !getCategory(categoryKey)) throw new AppError("VALIDATION_FAILED", "نوع النشاط غير معروف")
  if ((input.categoryKeys ?? []).some((k) => !getCategory(k))) throw new AppError("VALIDATION_FAILED", "نوع النشاط غير معروف")
  const types = [...new Set([...(categoryKey ? [categoryKey] : []), ...(input.categoryKeys ?? [])])].slice(0, MAX_TYPES)
  if (!categoryKey && types.length) categoryKey = types[0]
  const keywords = input.keywords?.trim() || null
  const searchTerms = canonicalTerms(input.searchTerms)
  if (!categoryKey && keywords) categoryKey = resolveCategory(keywords)
  if (!categoryKey && searchTerms) categoryKey = resolveCategory(searchTerms[0])
  if (!categoryKey && !keywords && !searchTerms) throw new AppError("VALIDATION_FAILED", "اختار تصنيف أو اكتب كلمات بحث")
  if (!cityKey) cityKey = null
  return {
    intent: input.intent,
    categoryKey,
    categoryKeys: types.length > 1 ? types : null,
    keywords,
    keywordsNormalized: keywords ? normalizeName(keywords) : null,
    searchTerms,
    governorateKey: gov.key,
    cityKey,
    districtKey,
    requirePhone: !!input.requirePhone,
    requireWebsite: !!input.requireWebsite,
    filters: canonicalFilters(input.filters),
  }
}

/** Trimmed, de-duplicated (Arabic-normalized), order kept; null when empty. */
export function canonicalTerms(terms: string[] | null | undefined): string[] | null {
  const out: string[] = []
  const seen = new Set<string>()
  for (const t of terms ?? []) {
    const clean = t.replace(/\s+/g, " ").trim()
    const n = normalizeName(clean)
    if (n.length >= 2 && !seen.has(n)) {
      seen.add(n)
      out.push(clean)
    }
  }
  return out.length ? out.slice(0, MAX_SEARCH_TERMS) : null
}

/** Stable hash used for query coalescing/caching (count/mode excluded). */
export function queryHash(q: CanonicalQuery): string {
  const material = JSON.stringify({
    c: q.categoryKey, k: q.keywordsNormalized, g: q.governorateKey, ci: q.cityKey, d: q.districtKey,
    p: q.requirePhone, w: q.requireWebsite,
    ...(q.categoryKeys && q.categoryKeys.length > 1 ? { cs: q.categoryKeys } : {}),
    // Order matters (it decides which phrase is searched first); absent → same hash as before.
    ...(q.searchTerms?.length ? { t: q.searchTerms.map(normalizeName) } : {}),
    // Filters change what is delivered, so they are part of the identity (absent → same hash as before).
    ...(q.filters ? { f: q.filters } : {}),
  })
  return createHash("sha256").update(material).digest("hex").slice(0, 32)
}
