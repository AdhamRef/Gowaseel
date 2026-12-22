import type { AudiencePlan } from "@prisma/client"
import { PLAN } from "@/content/copy/plan"
import { defaultSearchTermsFor, getCategory } from "../taxonomy/categories"
import { getCity, getGovernorate } from "../taxonomy/geo"
import type { PlanCriterion } from "./objectives"
import { MAX_PLAN_TERMS, planInputsSchema, planPresentationSchema, type PlanConfig, type PlanInputs, type PlanPresentation } from "./schema"

/**
 * Deterministic plan pieces — used when AI is off, fails, is over quota, or
 * its text fails the guardrails — plus the ONLY shape a plan leaves the
 * server in (`toPublicPlan`). Private config never reaches the browser.
 */

export function areaLabel(inputs: Pick<PlanInputs, "governorateKey" | "cityKey">): string {
  const gov = getGovernorate(inputs.governorateKey)
  const city = inputs.cityKey ? getCity(inputs.governorateKey, inputs.cityKey) : null
  return city && gov ? `${city.ar}، ${gov.ar}` : gov?.ar ?? ""
}

/** Targeting without AI: the customer's own picks + taxonomy phrases. */
export function fallbackConfig(inputs: PlanInputs): PlanConfig {
  return {
    categoryKeys: inputs.categoryKeys,
    searchTerms: defaultSearchTermsFor(inputs.categoryKeys, inputs.customAudience).slice(0, MAX_PLAN_TERMS),
    objective: inputs.objective,
  }
}

/** Up to three labels describing exactly what the compiled search applies. */
export function criteriaLabels(criteria: PlanCriterion[], area: string, hasTypes: boolean): string[] {
  const out: string[] = criteria.map((c) => PLAN.criteria[c])
  if (out.length < 3) out.push(PLAN.criteria.sameArea(area))
  if (out.length < 3 && hasTypes) out.push(PLAN.criteria.matchedTypes)
  return out.slice(0, 3)
}

/** «مطاعم، كافيهات وعيادات» */
export function joinArabic(labels: string[]): string {
  return labels.length <= 1 ? labels.join("") : `${labels.slice(0, -1).join("، ")} و${labels[labels.length - 1]}`
}

export function categoryChips(keys: string[]) {
  return keys.flatMap((k) => {
    const c = getCategory(k)
    return c ? [{ key: c.key, label: c.ar }] : []
  })
}

export function fallbackPresentation(inputs: PlanInputs, config: PlanConfig, criteria: PlanCriterion[]): PlanPresentation {
  const area = areaLabel(inputs)
  const chips = categoryChips(config.categoryKeys)
  const types = joinArabic(chips.map((c) => c.label))
  return planPresentationSchema.parse({
    headline: PLAN.fallback.headline(area),
    summary: types ? PLAN.fallback.summary(types, area) : PLAN.fallback.summaryNoTypes(area),
    reasons: [...(chips.length ? [PLAN.fallback.reasons.types] : []), PLAN.fallback.reasons.area(area), PLAN.fallback.reasons.criteria],
    criteria: criteriaLabels(criteria, area, chips.length > 0),
    openingMessage: PLAN.fallback.opener(inputs.offer.slice(0, 300)),
    categories: chips,
    area,
  })
}

/**
 * What the browser may see. No config, no search phrases, no fingerprint, no
 * ids beyond the plan's own. `answers` are the customer's own inputs (for editing).
 */
export interface PublicPlan {
  id: string
  status: AudiencePlan["status"]
  objective: PlanInputs["objective"]
  answers: PlanInputs | null
  /** Only once generated (null while drafting or configuring). */
  presentation: PlanPresentation | null
  generatedAt: string | null
  canRegenerate: boolean
  /** The paid campaign running this plan (the customer's own results page). */
  campaignId: string | null
  /** Paid, but the campaign didn't start: the customer can start it (no detail of why). */
  needsLaunch: boolean
  /** Phase 1: the package the customer picked for this plan (null = none yet). Pre-select it at checkout. */
  packageKey: string | null
}

export function toPublicPlan(
  plan: Pick<AudiencePlan, "id" | "status" | "inputs" | "presentation" | "generatedAt"> & Partial<Pick<AudiencePlan, "searchJobId" | "launchError" | "packageKey">>,
  opts: { canRegenerate: boolean },
): PublicPlan {
  const p = planPresentationSchema.safeParse(plan.presentation)
  const answers = planInputsSchema.safeParse(plan.inputs)
  const shown = plan.status !== "DRAFT" && plan.status !== "CONFIGURING"
  return {
    id: plan.id,
    status: plan.status,
    objective: answers.success ? answers.data.objective : "best_fit",
    answers: answers.success ? answers.data : null,
    presentation: shown && p.success ? p.data : null,
    generatedAt: plan.generatedAt ? plan.generatedAt.toISOString() : null,
    canRegenerate: opts.canRegenerate,
    campaignId: plan.searchJobId ?? null,
    needsLaunch: plan.status === "PAID" && !plan.searchJobId,
    packageKey: plan.packageKey ?? null,
  }
}
