import type { CreditPackage } from "@prisma/client"
import { PLANS, getPlan, planCompanies, type Plan } from "@/content/plans"

/**
 * The plan catalog lives in code (content/plans.ts). This turns a plan into
 * the CreditPackage shape the rest of the app already uses (checkout,
 * recommendations, dashboard, margins), with the quantities that apply now.
 */
export type CatalogPackage = CreditPackage & { plan: Plan }

const EPOCH = new Date(0)

export function planToPackage(p: Plan, idx: number, now = new Date()): CatalogPackage {
  const companies = planCompanies(p, now)
  return {
    id: `plan_${p.key}`,
    key: p.key,
    name: p.name,
    description: p.tagline,
    priceMinor: Math.round(p.priceEgp * 100),
    currency: "EGP",
    credits: companies,
    aiInsights: p.aiPerCompany ? companies : 0,
    deepResearch: Math.floor(companies * p.deepResearchShare),
    exportAllowed: p.exportAllowed,
    enabled: true,
    sortOrder: idx + 1,
    createdAt: EPOCH,
    updatedAt: EPOCH,
    plan: p,
  }
}

export function catalog(now = new Date()): CatalogPackage[] {
  return PLANS.map((p, i) => planToPackage(p, i, now))
}

export function catalogPackage(key: string, now = new Date()): CatalogPackage | null {
  const p = getPlan(key)
  return p ? planToPackage(p, PLANS.indexOf(p), now) : null
}

/** Perks recorded on the order at checkout, so later code edits never change what was bought. */
export function planPerksSnapshot(p: Plan) {
  return { library: p.library, replacementGuarantee: p.replacementGuarantee, prioritySupport: p.prioritySupport }
}
