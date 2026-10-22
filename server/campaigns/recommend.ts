/**
 * Package recommendation (pure — safe to import in client components).
 * Picks the cheapest enabled package that covers the requested campaign:
 * leads (credits), AI insights and deep research. Ties → fewer credits.
 * Returns null when no single package covers it (the UI then lists all).
 */
export interface PackageLike {
  key: string
  name: string
  priceMinor: number
  credits: number
  aiInsights?: number | null
  deepResearch?: number | null
  enabled?: boolean
}

export interface CampaignNeed {
  leads: number
  /** AI insights needed (0 for data-only campaigns). */
  ai: number
  research: number
}

export function covers(p: PackageLike, need: CampaignNeed) {
  return p.credits >= need.leads && (p.aiInsights ?? 0) >= need.ai && (p.deepResearch ?? 0) >= need.research
}

export function recommendPackage<T extends PackageLike>(packages: T[], need: CampaignNeed): T | null {
  const ok = packages.filter((p) => p.enabled !== false && covers(p, need))
  if (!ok.length) return null
  return [...ok].sort((a, b) => a.priceMinor - b.priceMinor || a.credits - b.credits)[0]
}
