import { createHash } from "crypto"
import { z } from "zod"
import { normalizeName } from "../normalize/arabic"
import { MAX_TYPES, getCategory, resolveCategory } from "../taxonomy/categories"
import { getCity, getGovernorate } from "../taxonomy/geo"
import { AppError } from "../errors"

/**
 * Audience plans. Three shapes:
 *  - inputs:       what the customer answered (untrusted text, validated here)
 *  - config:       private targeting (categories, search phrases, objective) — server only
 *  - presentation: the customer-facing explanation — the only thing the browser sees
 */

export const PLAN_SCHEMA_VERSION = 1
export const OBJECTIVES = ["best_fit", "digital_growth", "established", "broad_reach"] as const
export type Objective = (typeof OBJECTIVES)[number]
/** Search phrases one plan may use (the search pipeline allows 15; plans stay tighter). */
export const MAX_PLAN_TERMS = 10

const text = (max: number) => z.string().trim().max(max)

export const planInputsSchema = z.object({
  /** Seller industry: an INDUSTRIES slug or the customer's own words. */
  industry: text(80).optional().nullable(),
  offer: z.string().trim().min(3).max(300),
  categoryKeys: z.array(z.string().max(64)).max(MAX_TYPES).default([]),
  /** Free-text audience («محلات موبايلات») when the taxonomy chips aren't enough. */
  customAudience: text(200).optional().nullable(),
  governorateKey: z.string().max(64),
  cityKey: z.string().max(64).optional().nullable(),
  objective: z.enum(OBJECTIVES).default("best_fit"),
})
export type PlanInputs = z.infer<typeof planInputsSchema>

/** Private targeting. Every field is re-validated by the compiler before use. */
export const planConfigSchema = z.object({
  categoryKeys: z.array(z.string().max(64)).max(MAX_TYPES),
  searchTerms: z.array(z.string().trim().min(2).max(60)).max(MAX_PLAN_TERMS),
  objective: z.enum(OBJECTIVES),
})
export type PlanConfig = z.infer<typeof planConfigSchema>

export const planPresentationSchema = z.object({
  headline: z.string().trim().min(3).max(90),
  summary: z.string().trim().min(3).max(320),
  reasons: z.array(z.string().trim().min(3).max(140)).min(1).max(3),
  /** Exactly the criteria the compiled search applies (labels from content/copy/plan.ts). */
  criteria: z.array(z.string().trim().min(3).max(120)).min(1).max(3),
  openingMessage: z.string().trim().min(10).max(500),
  categories: z.array(z.object({ key: z.string(), label: z.string() })).max(MAX_TYPES),
  area: z.string().max(120),
  /** Optional single follow-up question; each option is just a different objective. */
  clarification: z
    .object({
      kind: z.enum(["website_preference", "coverage_preference"]),
      question: z.string().max(160),
      options: z.array(z.object({ objective: z.enum(OBJECTIVES), label: z.string().max(60) })).min(2).max(2),
    })
    .nullable()
    .optional(),
})
export type PlanPresentation = z.infer<typeof planPresentationSchema>

/**
 * Inputs → validated, normalized inputs. Unknown category keys are dropped,
 * the custom audience may add one taxonomy match, unknown geo is rejected
 * (no silent widening of the area).
 */
export function normalizeInputs(raw: unknown): PlanInputs {
  const i = planInputsSchema.parse(raw)
  const gov = getGovernorate(i.governorateKey)
  if (!gov) throw new AppError("VALIDATION_FAILED", "المحافظة غير معروفة")
  const cityKey = i.cityKey && getCity(gov.key, i.cityKey) ? i.cityKey : null
  if (i.cityKey && !cityKey) throw new AppError("VALIDATION_FAILED", "المدينة غير معروفة")
  const custom = i.customAudience?.replace(/\s+/g, " ").trim() || null
  const fromText = custom ? resolveCategory(custom) : null
  const categoryKeys = [...new Set([...i.categoryKeys, ...(fromText ? [fromText] : [])].filter((k) => !!getCategory(k)))].slice(0, MAX_TYPES)
  if (!categoryKeys.length && (!custom || custom.length < 2)) throw new AppError("VALIDATION_FAILED", "اختار نوع نشاط واحد على الأقل أو اكتب الشركات اللي بتستهدفها")
  return {
    industry: i.industry?.replace(/\s+/g, " ").trim() || null,
    offer: i.offer.replace(/\s+/g, " ").trim(),
    categoryKeys,
    customAudience: custom,
    governorateKey: gov.key,
    cityKey,
    objective: i.objective,
  }
}

/** Stable dedup key: same answers (after normalization) + same prompt/model = same plan. */
export function planFingerprint(inputs: PlanInputs, promptVersion: string, model: string): string {
  const canon = {
    v: PLAN_SCHEMA_VERSION,
    p: promptVersion,
    m: model,
    industry: normalizeName(inputs.industry ?? ""),
    offer: normalizeName(inputs.offer),
    categories: [...inputs.categoryKeys].sort(),
    custom: normalizeName(inputs.customAudience ?? ""),
    gov: inputs.governorateKey,
    city: inputs.cityKey ?? "",
    objective: inputs.objective,
  }
  return createHash("sha256").update(JSON.stringify(canon)).digest("hex")
}
