import { createHash } from "crypto"
import { z } from "zod"
import { normalizeName } from "../normalize/arabic"
import { getCategory, resolveCategory } from "../taxonomy/categories"
import { getCity, getDistrict, getGovernorate } from "../taxonomy/geo"
import { AppError } from "../errors"
import { canonicalFilters, leadFiltersSchema, type LeadFilters } from "../discovery/filters"

export const searchRequestSchema = z.object({
  intent: z.enum(["INDIVIDUAL", "BUSINESS"]),
  mode: z.enum(["PAID", "PREVIEW"]).default("PAID"),
  categoryKey: z.string().max(64).optional().nullable(),
  keywords: z.string().trim().max(120).optional().nullable(),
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
  keywords: string | null
  keywordsNormalized: string | null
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
  const keywords = input.keywords?.trim() || null
  if (!categoryKey && keywords) categoryKey = resolveCategory(keywords)
  if (!categoryKey && !keywords) throw new AppError("VALIDATION_FAILED", "اختار تصنيف أو اكتب كلمات بحث")
  if (!cityKey) cityKey = null
  return {
    intent: input.intent,
    categoryKey,
    keywords,
    keywordsNormalized: keywords ? normalizeName(keywords) : null,
    governorateKey: gov.key,
    cityKey,
    districtKey,
    requirePhone: !!input.requirePhone,
    requireWebsite: !!input.requireWebsite,
    filters: canonicalFilters(input.filters),
  }
}

/** Stable hash used for query coalescing/caching (count/mode excluded). */
export function queryHash(q: CanonicalQuery): string {
  const material = JSON.stringify({
    c: q.categoryKey, k: q.keywordsNormalized, g: q.governorateKey, ci: q.cityKey, d: q.districtKey,
    p: q.requirePhone, w: q.requireWebsite,
    // Filters change what is delivered, so they are part of the identity (absent → same hash as before).
    ...(q.filters ? { f: q.filters } : {}),
  })
  return createHash("sha256").update(material).digest("hex").slice(0, 32)
}
