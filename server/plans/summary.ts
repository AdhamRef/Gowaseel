import type { AudiencePlan } from "@prisma/client"
import { catalogPackage } from "../payments/plans"
import { getCategory } from "../taxonomy/categories"
import { areaLabel, joinArabic } from "./presentation"
import { planInputsSchema, planPresentationSchema } from "./schema"

/**
 * Phase 1 — the one-line plan summary shown on the dashboard, the confirm-and-pay
 * screen and the order page: «مطاعم وكافيهات · الجيزة». Built from the
 * customer's own answers / the plan's public presentation (never its private config).
 */
export interface PlanSummary {
  id: string
  status: AudiencePlan["status"]
  /** «مطاعم وكافيهات · الجيزة» */
  label: string
  /** Business types in Arabic («مطاعم», «كافيهات»), or the customer's own words. */
  types: string[]
  /** «6 أكتوبر، الجيزة» */
  area: string
  categoryKeys: string[]
  governorateKey: string | null
  cityKey: string | null
  /** The package the customer picked for this plan (null = not picked yet; never defaulted to the most expensive). */
  packageKey: string | null
  packageName: string | null
  priceMinor: number | null
}

export function planSummary(plan: Pick<AudiencePlan, "id" | "status" | "inputs" | "presentation"> & { packageKey?: string | null }): PlanSummary {
  const inputs = planInputsSchema.safeParse(plan.inputs)
  const pres = planPresentationSchema.safeParse(plan.presentation)
  const keys = pres.success && pres.data.categories.length ? pres.data.categories.map((c) => c.key) : inputs.success ? inputs.data.categoryKeys : []
  const types = pres.success && pres.data.categories.length
    ? pres.data.categories.map((c) => c.label)
    : keys.map((k) => getCategory(k)?.ar).filter((x): x is string => !!x)
  if (!types.length && inputs.success && inputs.data.customAudience) types.push(inputs.data.customAudience)
  const area = pres.success && pres.data.area ? pres.data.area : inputs.success ? areaLabel(inputs.data) : ""
  const pkg = plan.packageKey ? catalogPackage(plan.packageKey) : null
  return {
    id: plan.id,
    status: plan.status,
    label: [joinArabic(types), area].filter(Boolean).join(" · "),
    types,
    area,
    categoryKeys: keys,
    governorateKey: inputs.success ? inputs.data.governorateKey : null,
    cityKey: inputs.success ? inputs.data.cityKey ?? null : null,
    packageKey: pkg ? pkg.key : null,
    packageName: pkg ? pkg.name : null,
    priceMinor: pkg ? pkg.priceMinor : null,
  }
}
