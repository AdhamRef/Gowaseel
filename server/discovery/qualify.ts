import type { NormalizedBusiness } from "./normalize"

export interface Completeness {
  name: boolean
  category: boolean
  geo: boolean
  address: boolean
  phone: boolean
  website: boolean
  email: boolean
  coordinates: boolean
}

const WEIGHTS: Record<keyof Completeness, number> = {
  name: 10, category: 10, geo: 10, address: 10, phone: 25, website: 20, email: 10, coordinates: 5,
}

type Fields = Pick<NormalizedBusiness, "displayName" | "categoryKey" | "address" | "phones" | "website" | "emails" | "lat" | "lng"> & {
  governorateKey: string | null
}

export function completenessOf(b: Fields): Completeness {
  return {
    name: !!b.displayName,
    category: !!b.categoryKey,
    geo: !!b.governorateKey,
    address: !!b.address,
    phone: b.phones.length > 0,
    website: !!b.website,
    email: b.emails.length > 0,
    coordinates: b.lat !== null && b.lng !== null,
  }
}

/** 0..100 field-coverage score (NOT a verification or quality claim). */
export function coverageScore(c: Completeness): number {
  return (Object.keys(WEIGHTS) as (keyof Completeness)[]).reduce((s, k) => s + (c[k] ? WEIGHTS[k] : 0), 0)
}

export interface QualificationRules {
  anyOf: ("phone" | "website" | "email")[]
  requirePhone: boolean
  requireWebsite: boolean
  minCoverageScore: number
  providerRequiredFields: string[]
}

export type QualificationOutcome = { qualified: true; score: number } | { qualified: false; reason: string; score: number }

/**
 * A deliverable ("qualified") record must be open, have a contact channel
 * from `anyOf`, satisfy the user's requirements and provider requirements.
 * Unqualified rows are never charged.
 */
export function qualify(b: Fields & { closed?: boolean }, rules: QualificationRules): QualificationOutcome {
  const c = completenessOf(b)
  const score = coverageScore(c)
  if (b.closed) return { qualified: false, reason: "CLOSED", score }
  if (!c.name) return { qualified: false, reason: "NO_NAME", score }
  if (!rules.anyOf.some((f) => c[f])) return { qualified: false, reason: "NO_CONTACT_CHANNEL", score }
  if (rules.requirePhone && !c.phone) return { qualified: false, reason: "PHONE_REQUIRED", score }
  if (rules.requireWebsite && !c.website) return { qualified: false, reason: "WEBSITE_REQUIRED", score }
  for (const f of rules.providerRequiredFields) {
    if (f in c && !c[f as keyof Completeness]) return { qualified: false, reason: `PROVIDER_REQUIRES_${f.toUpperCase()}`, score }
  }
  if (score < rules.minCoverageScore) return { qualified: false, reason: "LOW_COVERAGE", score }
  return { qualified: true, score }
}
