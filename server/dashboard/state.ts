import { recommendPackage, type PackageLike } from "../campaigns/recommend"
import { shortfall } from "../campaigns/resume"

/**
 * Dashboard state machine (spec §12) — pure, unit-tested. Picks ONE primary
 * situation from real account data. Only `insufficient` carries an upgrade
 * prompt (a decision point: the customer's own last campaign no longer fits
 * the balance).
 */
export interface StateCampaign {
  id: string
  label: string
  status: string
  mode: "PAID" | "PREVIEW"
  ai: boolean
  requestedCount: number
  fulfilledCount: number
  duplicateCount: number
  aiStatus: string | null
  createdAt: Date
  finishedAt: Date | null
  /** Builder link that repeats this campaign (same targeting and offer). */
  repeatHref: string
}

export interface StateInput {
  now: Date
  wallet: { available: number; ai: number; research: number; trialRemaining: number }
  creditsPerRecord: number
  openOrder: { id: string; reference: string; status: string } | null
  resume: { label: string; path: string } | null
  /** Newest first. */
  campaigns: StateCampaign[]
  /** Stats for the latest finished campaign (null when none). */
  latestStats: { withPhone: number; saved: number; aiReady: number } | null
  packages: PackageLike[]
  newCampaignHref: string
}

export type DashboardState =
  | { kind: "resume"; label: string; path: string }
  | { kind: "pendingPayment"; order: { id: string; reference: string; status: string } }
  | { kind: "running"; campaign: StateCampaign; stage: CampaignStage }
  | { kind: "completed"; campaign: StateCampaign; stats: { delivered: number; withPhone: number; saved: number; aiReady: number } }
  | {
      kind: "insufficient"
      campaign: StateCampaign
      need: { leads: number; ai: number; research: number }
      gap: { leads: number; ai: number; research: number }
      recommended: { key: string; name: string; priceMinor: number } | null
    }
  | { kind: "creditsReady"; companies: number; withAi: number }
  | { kind: "newUser"; trialRemaining: number; href: string }

export type CampaignStage = "queued" | "collecting" | "ai" | "done"

/** Real stage from job status + AI phase — no invented percentages. */
export function campaignStage(c: { status: string; ai: boolean; aiStatus: string | null }): CampaignStage {
  if (c.status === "QUEUED") return "queued"
  if (c.status === "RUNNING") return "collecting"
  if (c.ai && (c.aiStatus === "PENDING" || c.aiStatus === "RUNNING")) return "ai"
  return "done"
}

const RECENT_DAYS = 14
const DONE = new Set(["COMPLETED", "PARTIAL"])

export function deriveDashboardState(i: StateInput): DashboardState {
  if (i.resume) return { kind: "resume", ...i.resume }
  if (i.openOrder) return { kind: "pendingPayment", order: i.openOrder }

  const active = i.campaigns.find((c) => campaignStage(c) !== "done")
  if (active) return { kind: "running", campaign: active, stage: campaignStage(active) }

  const latest = i.campaigns[0]
  const recent = latest && DONE.has(latest.status) && latest.fulfilledCount > 0 && i.now.getTime() - (latest.finishedAt ?? latest.createdAt).getTime() <= RECENT_DAYS * 86400_000
  if (recent && i.latestStats) {
    return { kind: "completed", campaign: latest, stats: { delivered: latest.fulfilledCount, ...i.latestStats } }
  }

  const cpr = Math.max(1, i.creditsPerRecord)
  const companies = Math.floor(i.wallet.available / cpr)
  // Reference = the customer's own most recent campaign (paid or preview).
  if (latest) {
    const need = { leads: latest.requestedCount * cpr, ai: latest.ai ? latest.requestedCount : 0, research: 0 }
    const gap = shortfall(need, { leads: i.wallet.available, ai: i.wallet.ai, research: i.wallet.research })
    const cannotRepeat = gap.leads > 0 || gap.ai > 0
    if (cannotRepeat && (i.wallet.trialRemaining === 0 || latest.mode === "PAID")) {
      const pkg = recommendPackage(i.packages, gap)
      return { kind: "insufficient", campaign: latest, need, gap, recommended: pkg ? { key: pkg.key, name: pkg.name, priceMinor: pkg.priceMinor } : null }
    }
  }

  if (companies >= 1) return { kind: "creditsReady", companies, withAi: Math.min(companies, i.wallet.ai) }
  return { kind: "newUser", trialRemaining: i.wallet.trialRemaining, href: i.newCampaignHref }
}
