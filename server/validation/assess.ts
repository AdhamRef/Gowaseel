import { normalizeName } from "../normalize/arabic"
import { containsAny } from "../discovery/filters"
import { categoryRelation } from "../taxonomy/categories"
import type { OperatingStatus } from "./status"
import type { ReviewCheckStatus } from "./reviews"
import { WEBSITE_UNUSABLE, type WebsiteStatus } from "./website"
import type { PhoneCheck } from "./phone"

/**
 * Lead validation scores — three independent assessments, never combined
 * into one number (docs/LEAD_VALIDATION.md):
 *
 *  - matchScore (0–100): how well the business fits the requested category,
 *    area and keywords.
 *  - activityConfidence (state): how much evidence supports that it operates.
 *  - contactabilityScore (0–100): how usable/verified its contact channels are.
 *
 * These are transparent initial RULES, not calibrated probabilities. Missing
 * evidence never subtracts anything; correlated signals (rating and review
 * count) count once; nothing short of a current, source-reported permanent
 * closure is ever turned into "closed".
 */

export interface Signal {
  key: string
  value: string | number | boolean | null
  source: string | null
  at: string | null
  /** How the rule used it: decides the state, supports it, contradicts it, or recorded only. */
  effect: "primary" | "supporting" | "contrary" | "none"
}

// ───────────────────────── activity ─────────────────────────

export type ActivityState = "high_confidence" | "medium_confidence" | "uncertain" | "confirmed_closed" | "needs_review"

export const ACTIVITY_RANK: Record<ActivityState, number> = {
  high_confidence: 4, medium_confidence: 3, uncertain: 2, needs_review: 1, confirmed_closed: 0,
}

export interface ActivityConfig {
  /** A source status older than this is not "current". */
  statusMaxAgeDays: number
  /** A review newer than this counts as recent. */
  reviewRecentDays: number
}

/** Listing engagement: one signal from review count (rating is the same signal, not a second one). */
export const ENGAGEMENT_MIN_REVIEWS = 5
/** A review this close to a reported permanent closure contradicts it. */
export const CLOSURE_CONFLICT_DAYS = 30

export interface ActivityInput {
  status: OperatingStatus
  statusSource: string | null
  statusAt: Date | null
  review: { status: ReviewCheckStatus | null; latestReviewAt: Date | null; checkedAt: Date | null; source: string | null } | null
  reviewCount: number | null
  rating: number | null
  website: { status: WebsiteStatus | null; checkedAt: Date | null } | null
}

export interface ActivityAssessment {
  state: ActivityState
  reasons: string[]
  evidence: Signal[]
}

const DAY = 86400_000
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null)

export function assessActivity(input: ActivityInput, cfg: ActivityConfig, now = new Date()): ActivityAssessment {
  const statusFresh = !!input.statusAt && now.getTime() - input.statusAt.getTime() <= cfg.statusMaxAgeDays * DAY
  const latest = input.review?.latestReviewAt ?? null
  const reviewAgeDays = latest ? (now.getTime() - latest.getTime()) / DAY : null
  const recentReview = reviewAgeDays !== null && reviewAgeDays <= cfg.reviewRecentDays
  const engagement = input.reviewCount !== null && input.reviewCount >= ENGAGEMENT_MIN_REVIEWS
  const websiteUp = input.website?.status === "REACHABLE"

  const evidence: Signal[] = [
    { key: "provider_status", value: input.status, source: input.statusSource, at: iso(input.statusAt), effect: input.status === "unknown" ? "none" : "primary" },
  ]
  if (input.review?.status) {
    evidence.push({
      key: "latest_review", value: iso(latest) ?? input.review.status, source: input.review.source, at: iso(input.review.checkedAt),
      effect: recentReview ? (input.status === "permanently_closed" ? "contrary" : "supporting") : "none",
    })
  }
  if (input.reviewCount !== null || input.rating !== null) {
    evidence.push({ key: "listing_engagement", value: input.reviewCount, source: input.statusSource, at: iso(input.statusAt), effect: engagement ? "supporting" : "none" })
  }
  if (input.website?.status) {
    evidence.push({ key: "website_check", value: input.website.status, source: "gowasel", at: iso(input.website.checkedAt), effect: websiteUp ? "supporting" : "none" })
  }

  const reasons: string[] = []
  const notes = () => {
    if (latest && !recentReview) reasons.push("LATEST_REVIEW_OLD")
    if (input.review?.status && input.review.status !== "FOUND") reasons.push(`REVIEW_${input.review.status}`)
  }
  let state: ActivityState
  switch (input.status) {
    case "permanently_closed":
      if (!statusFresh) {
        state = "needs_review"
        reasons.push("CLOSED_STATUS_NOT_CURRENT")
      } else if (reviewAgeDays !== null && reviewAgeDays <= CLOSURE_CONFLICT_DAYS) {
        state = "needs_review"
        reasons.push("CLOSED_BUT_RECENT_REVIEW")
      } else {
        state = "confirmed_closed"
        reasons.push("SOURCE_REPORTS_PERMANENTLY_CLOSED")
      }
      break
    case "temporarily_closed":
      // A recent review does not override a reported temporary closure.
      state = "needs_review"
      reasons.push("SOURCE_REPORTS_TEMPORARILY_CLOSED")
      if (recentReview) reasons.push("RECENT_REVIEW")
      break
    case "operational": {
      reasons.push(statusFresh ? "SOURCE_REPORTS_OPERATIONAL" : "OPERATIONAL_STATUS_NOT_CURRENT")
      const weak = (engagement ? 1 : 0) + (websiteUp ? 1 : 0)
      if (statusFresh && recentReview) {
        state = "high_confidence"
        reasons.push("RECENT_REVIEW")
      } else if (statusFresh && weak >= 2) {
        state = "high_confidence"
        reasons.push("LISTING_ENGAGEMENT", "WEBSITE_REACHABLE")
      } else {
        state = "medium_confidence"
        if (recentReview) reasons.push("RECENT_REVIEW")
      }
      notes()
      break
    }
    default:
      reasons.push("STATUS_UNKNOWN")
      if (recentReview) {
        state = "medium_confidence"
        reasons.push("RECENT_REVIEW")
      } else {
        state = "uncertain"
        if (engagement) reasons.push("LISTING_ENGAGEMENT")
        if (websiteUp) reasons.push("WEBSITE_REACHABLE")
      }
      notes()
  }
  return { state, reasons, evidence }
}

// ───────────────────────── contactability ─────────────────────────

export interface ContactInput {
  phoneChecks: PhoneCheck[]
  website: string | null
  websiteCheck: { status: WebsiteStatus | null } | null
  emails: string[]
  socialLinks: string[]
}

export interface ContactAssessment {
  score: number
  reasons: string[]
  channels: {
    phone: { points: number; valid: number; lineTypes: string[]; connectivity: "NOT_VERIFIED" | "VERIFIED"; whatsapp: "NOT_VERIFIED" | "VERIFIED" }
    website: { points: number; status: WebsiteStatus | "NOT_CHECKED" | "NONE" }
    email: { points: number; count: number }
    social: { points: number; count: number }
  }
}

/** Points per channel (max 100). Unverified presence earns less than a verified check. */
export const CONTACT_POINTS = { phoneValid: 35, phoneSecond: 5, websiteReachable: 30, websiteUnverified: 18, email: 20, social: 10 } as const

export function assessContactability(input: ContactInput): ContactAssessment {
  const reasons: string[] = []
  const valid = input.phoneChecks.filter((p) => p.syntax === "VALID")
  let phonePts = 0
  if (valid.length) {
    phonePts = CONTACT_POINTS.phoneValid + (valid.length > 1 ? CONTACT_POINTS.phoneSecond : 0)
    reasons.push("PHONE_NUMBER_PLAN_VALID")
  } else if (input.phoneChecks.length) reasons.push("PHONE_INVALID")
  const connectivity = valid.some((p) => p.connectivity === "VERIFIED") ? "VERIFIED" : "NOT_VERIFIED"
  const whatsapp = valid.some((p) => p.whatsapp === "VERIFIED") ? "VERIFIED" : "NOT_VERIFIED"
  if (valid.length && connectivity === "NOT_VERIFIED") reasons.push("PHONE_CONNECTIVITY_NOT_VERIFIED")

  let webPts = 0
  let webStatus: ContactAssessment["channels"]["website"]["status"] = "NONE"
  if (input.website) {
    webStatus = input.websiteCheck?.status ?? "NOT_CHECKED"
    if (webStatus === "REACHABLE") {
      webPts = CONTACT_POINTS.websiteReachable
      reasons.push("WEBSITE_REACHABLE")
    } else if (WEBSITE_UNUSABLE.has(webStatus as WebsiteStatus)) {
      reasons.push(webStatus === "BLOCKED_UNSAFE" ? "WEBSITE_UNSAFE_TARGET" : "WEBSITE_UNUSABLE")
    } else {
      webPts = CONTACT_POINTS.websiteUnverified
      reasons.push(webStatus === "INCONCLUSIVE" ? "WEBSITE_CHECK_INCONCLUSIVE" : "WEBSITE_PRESENT_NOT_CHECKED")
    }
  }
  const emailPts = input.emails.length ? CONTACT_POINTS.email : 0
  if (emailPts) reasons.push("EMAIL_SYNTAX_ONLY")
  const socialPts = input.socialLinks.length ? CONTACT_POINTS.social : 0
  if (socialPts) reasons.push("SOCIAL_PROFILE_LISTED")
  if (!valid.length && !webPts && !emailPts && !socialPts) reasons.push("NO_USABLE_CHANNEL")

  return {
    score: Math.min(100, phonePts + webPts + emailPts + socialPts),
    reasons,
    channels: {
      phone: { points: phonePts, valid: valid.length, lineTypes: [...new Set(valid.map((p) => p.lineType))], connectivity, whatsapp },
      website: { points: webPts, status: webStatus },
      email: { points: emailPts, count: input.emails.length },
      social: { points: socialPts, count: input.socialLinks.length },
    },
  }
}

// ───────────────────────── targeting match ─────────────────────────

export interface MatchInput {
  displayName: string
  rawCategories: string[]
  categoryKey: string | null
  /** The category fell back to the searched one (source categories didn't map). */
  categoryFromQuery: boolean
  governorateKey: string | null
  cityKey: string | null
  districtKey: string | null
  /** The location fell back to the search area (the address didn't resolve). */
  geoFromQuery: boolean
}

export interface MatchQuery {
  categoryKey: string | null
  /** All targeted types (2+); a business matching any of them matches. */
  categoryKeys?: string[] | null
  governorateKey: string
  cityKey: string | null
  districtKey: string | null
  keywords: string | null
  includeTerms?: string[]
}

export interface MatchAssessment {
  score: number
  reasons: string[]
  parts: { category: number; location: number; keywords: number }
}

function areaPart(requested: string | null, actual: string | null, full: number, label: string, reasons: string[]): number {
  if (!requested) return full
  if (!actual) return full / 2
  if (actual === requested) return full
  reasons.push(`OUTSIDE_${label}`)
  return 0
}

/** category 40 + location 40 + keywords 20. */
export function assessMatch(b: MatchInput, q: MatchQuery): MatchAssessment {
  const reasons: string[] = []
  let category: number
  const targets = q.categoryKeys?.length ? q.categoryKeys : q.categoryKey ? [q.categoryKey] : []
  const rels = targets.map((k) => (b.categoryKey === k ? "same" : categoryRelation(b.categoryKey, k)))
  if (!targets.length) category = 40
  else if (b.categoryFromQuery) {
    category = 25
    reasons.push("CATEGORY_FROM_SEARCH")
  } else if (rels.some((r) => r === "same" || r === "parent")) {
    // A narrower or broader type of the same thing (fast food ↔ restaurants) is a match.
    category = 40
    reasons.push("CATEGORY_MATCH")
  } else if (rels.includes("group")) {
    category = 25
    reasons.push("CATEGORY_RELATED")
  } else {
    category = 5
    reasons.push("CATEGORY_DIFFERENT")
  }

  let location: number
  if (b.geoFromQuery) {
    location = 20
    reasons.push("LOCATION_ASSUMED_FROM_SEARCH")
  } else if (b.governorateKey && b.governorateKey !== q.governorateKey) {
    location = 0
    reasons.push("OUTSIDE_GOVERNORATE")
  } else {
    location = (b.governorateKey ? 20 : 10) + areaPart(q.cityKey, b.cityKey, 10, "CITY", reasons) + areaPart(q.districtKey, b.districtKey, 10, "DISTRICT", reasons)
    if (location === 40) reasons.push("LOCATION_MATCH")
  }

  const terms = [
    ...(q.keywords ? q.keywords.split(/[\s,،]+/).filter((w) => normalizeName(w).length >= 3) : []),
    ...(q.includeTerms ?? []),
  ]
  let keywords = 20
  if (terms.length) {
    if (containsAny([b.displayName, ...b.rawCategories], terms)) reasons.push("KEYWORD_MATCH")
    else {
      // The source returned it for the keywords; absence from the name is weak evidence.
      keywords = 10
      reasons.push("KEYWORD_NOT_IN_NAME")
    }
  }
  return { score: Math.round(category + location + keywords), reasons, parts: { category, location, keywords } }
}

// ───────────────────────── decision ─────────────────────────

export interface LeadControls {
  includeTemporarilyClosed: boolean
  /** "Operational only": a missing source status fails (the customer's explicit hard filter). */
  excludeUnknownStatus: boolean
  minActivity: "any" | "medium" | "high"
  minMatchScore: number
  minContactabilityScore: number
  /** Below this match score a delivered lead goes to the lower-confidence group. */
  lowMatchThreshold: number
}

export type QualityTier = "PRIMARY" | "LOWER_CONFIDENCE"

export interface LeadDecision {
  /** Exclusion reason, or null when the lead is deliverable. */
  exclude: string | null
  tier: QualityTier
  tierReasons: string[]
}

export function decideLead(
  a: { status: OperatingStatus; activity: ActivityAssessment; match: MatchAssessment; contact: ContactAssessment },
  c: LeadControls,
): LeadDecision {
  const tierReasons: string[] = []
  const strong = a.activity.state === "high_confidence" || a.activity.state === "medium_confidence"
  if (!strong) tierReasons.push(a.activity.state === "needs_review" ? "ACTIVITY_NEEDS_REVIEW" : "ACTIVITY_UNCERTAIN")
  if (a.match.score < c.lowMatchThreshold) tierReasons.push("LOW_MATCH")
  const tier: QualityTier = tierReasons.length ? "LOWER_CONFIDENCE" : "PRIMARY"
  const out = (exclude: string | null): LeadDecision => ({ exclude, tier, tierReasons })

  if (a.activity.state === "confirmed_closed") return out("PERMANENTLY_CLOSED")
  if (a.status === "temporarily_closed" && !c.includeTemporarilyClosed) return out("TEMPORARILY_CLOSED")
  if (a.status === "unknown" && c.excludeUnknownStatus) return out("STATUS_UNKNOWN_EXCLUDED")
  if (c.minActivity === "high" && a.activity.state !== "high_confidence") return out("ACTIVITY_BELOW_MIN")
  if (c.minActivity === "medium" && !strong) return out("ACTIVITY_BELOW_MIN")
  if (a.match.score < c.minMatchScore) return out("MATCH_BELOW_MIN")
  if (a.contact.score < c.minContactabilityScore) return out("CONTACTABILITY_BELOW_MIN")
  return out(null)
}
