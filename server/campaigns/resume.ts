/**
 * "Return to campaign" contract (Phase 4) — pure, safe for client and server.
 * When a customer leaves the builder to buy a package, the builder state is
 * encoded as a builder URL and stored on the payment order (itemSnapshot).
 * After admin approval the notification, order page and dashboard link back
 * to it with every answer filled. Only builder paths — and a free preview's own
 * results page (to unlock it after approval) — are ever accepted.
 */
export const RESUME_PATH = "/dashboard/campaigns/new"
/** A free preview's results page: /dashboard/results/<24-hex job id>. */
const PREVIEW_PATH = /^\/dashboard\/results\/[a-f0-9]{24}$/

export interface ReturnTo {
  /** Internal builder URL (path + query). */
  path: string
  /** Short human label, e.g. «مطاعم في الجيزة». */
  label: string
}

const MAX_PATH = 1500

/** Validate an untrusted return target; anything that isn't a builder URL is dropped. */
export function sanitizeReturnTo(raw: unknown): ReturnTo | null {
  if (!raw || typeof raw !== "object") return null
  const r = raw as Record<string, unknown>
  if (typeof r.path !== "string" || typeof r.label !== "string") return null
  const path = r.path.trim()
  if (!path || path.length > MAX_PATH || /[\s\\]/.test(path) || path.includes("//")) return null
  const builder = path === RESUME_PATH || path.startsWith(`${RESUME_PATH}?`)
  if (!builder && !PREVIEW_PATH.test(path.split("?")[0])) return null
  let url: URL
  try {
    url = new URL(path, "http://gw.local")
  } catch {
    return null
  }
  if (url.origin !== "http://gw.local" || (url.pathname !== RESUME_PATH && !PREVIEW_PATH.test(url.pathname))) return null
  const label = r.label.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 120)
  if (label.length < 2) return null
  return { path: `${url.pathname}${url.search}`, label }
}

/** Read the return target stored on an order snapshot (null when absent/invalid). */
export function readReturnTo(itemSnapshot: unknown): ReturnTo | null {
  if (!itemSnapshot || typeof itemSnapshot !== "object") return null
  return sanitizeReturnTo((itemSnapshot as { returnTo?: unknown }).returnTo)
}

export interface BuilderState {
  intent: "BUSINESS" | "INDIVIDUAL"
  mode: "AI_PROSPECTING" | "BASIC" | "PREVIEW"
  profileId: string | null
  offer: string | null
  categoryKey: string | null
  keywords: string | null
  /** All targeted types, main one first (absent = just categoryKey). */
  categoryKeys?: string[] | null
  /** Google Maps search keywords, in search order (absent = the type's suggestions). */
  searchTerms?: string[] | null
  governorateKey: string | null
  cityKey: string | null
  districtKey: string | null
  count: number
  requirePhone: boolean
  requireWebsite: boolean
  research: number
  campaignName: string | null
}

/** Builder URL that reopens the campaign at the review step with everything filled. */
export function resumeUrl(s: BuilderState) {
  return builderLink(s, { step: "review", from: "order" })
}

/** Prefilled builder URL; `step` picks where it opens (how = count/mode, review = summary). */
export function builderLink(s: BuilderState, opts: { step: "how" | "review"; from?: string }) {
  const qs = new URLSearchParams({ intent: s.intent, mode: s.mode, step: opts.step, count: String(s.count) })
  if (opts.from) qs.set("from", opts.from)
  if (s.profileId) qs.set("profile", s.profileId)
  if (s.offer?.trim()) qs.set("offer", s.offer.trim())
  if (s.categoryKey) qs.set("category", s.categoryKey)
  if (s.categoryKeys && s.categoryKeys.length > 1) qs.set("types", s.categoryKeys.join("|"))
  if (s.keywords?.trim()) qs.set("keywords", s.keywords.trim())
  if (s.searchTerms?.length) qs.set("terms", s.searchTerms.map((t) => t.replace(/\|/g, " ")).join("|"))
  if (s.governorateKey) qs.set("gov", s.governorateKey)
  if (s.cityKey) qs.set("city", s.cityKey)
  if (s.districtKey) qs.set("district", s.districtKey)
  if (s.requirePhone) qs.set("phone", "1")
  if (s.requireWebsite) qs.set("web", "1")
  if (s.research > 0) qs.set("research", String(s.research))
  if (s.campaignName?.trim()) qs.set("name", s.campaignName.trim())
  return `${RESUME_PATH}?${qs}`
}

/** What the campaign still lacks, given the live estimate (never negative). */
export function shortfall(need: { leads: number; ai: number; research: number }, have: { leads: number; ai: number; research: number }) {
  return {
    leads: Math.max(0, need.leads - have.leads),
    ai: Math.max(0, need.ai - have.ai),
    research: Math.max(0, need.research - have.research),
  }
}
