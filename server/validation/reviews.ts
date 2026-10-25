/**
 * Review recency evidence (Outscraper Google Maps Reviews endpoint).
 *
 * A recent review is a RECENCY signal, not proof the business operates; an
 * old or missing review is never evidence that it closed. The outcome of a
 * check is stored as one of these explicit states so "nothing came back"
 * is never confused with "checked: this place has no reviews".
 */

export type ReviewCheckStatus =
  /** Newest review timestamp retrieved. */
  | "FOUND"
  /** Review records came back, but none had a usable timestamp. */
  | "NO_REVIEW_DATE"
  /** Checked successfully: the place exists and reports zero reviews. */
  | "NO_REVIEWS_FOUND"
  /** The request succeeded but returned no review records for this place (place missing, or it has reviews we didn't get). */
  | "NO_REVIEWS_RETURNED"
  /** The review request failed or timed out. */
  | "FAILED"
  /** Not checked in this job (cost limit, cap, rate limit). Never stored on the business. */
  | "SKIPPED"

export interface ReviewEvidence {
  status: ReviewCheckStatus
  latestReviewAt: Date | null
  checkedAt: Date
  source: string
  /** Review records the vendor returned for this place (billing input). */
  reviewsReturned: number
  detail?: string
}

/** Checks whose result is worth caching for `reviewRefreshDays`. */
export const SUCCESSFUL_REVIEW_CHECKS: ReadonlySet<ReviewCheckStatus> = new Set(["FOUND", "NO_REVIEW_DATE", "NO_REVIEWS_FOUND"])

// Google Maps reviews do not predate this; anything earlier is malformed.
const MIN_REVIEW_MS = Date.UTC(2005, 0, 1)
const FUTURE_SLACK_MS = 24 * 3600_000

function inRange(ms: number, now: Date) {
  return Number.isFinite(ms) && ms >= MIN_REVIEW_MS && ms <= now.getTime() + FUTURE_SLACK_MS
}

/**
 * Review time from a documented review record: `review_timestamp` (unix
 * seconds) first, then `review_datetime_utc` ("MM/DD/YYYY HH:mm:ss", UTC).
 * Malformed or out-of-range values → null.
 */
export function parseReviewTime(r: unknown, now = new Date()): Date | null {
  if (!r || typeof r !== "object") return null
  const rec = r as Record<string, unknown>
  const ts = typeof rec.review_timestamp === "number" ? rec.review_timestamp : typeof rec.review_timestamp === "string" && /^\d+$/.test(rec.review_timestamp) ? Number(rec.review_timestamp) : null
  if (ts !== null) {
    const ms = ts * 1000
    if (inRange(ms, now)) return new Date(ms)
  }
  const dt = typeof rec.review_datetime_utc === "string" ? rec.review_datetime_utc.trim() : ""
  const m = dt.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2}):(\d{2})$/)
  if (m) {
    const [mo, d, y, h, mi, s] = m.slice(1).map(Number)
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h < 24 && mi < 60 && s < 60) {
      const ms = Date.UTC(y, mo - 1, d, h, mi, s)
      if (inRange(ms, now)) return new Date(ms)
    }
  }
  return null
}

export function latestReviewTime(reviews: unknown, now = new Date()): { latest: Date | null; returned: number } {
  if (!Array.isArray(reviews)) return { latest: null, returned: 0 }
  let latest: Date | null = null
  for (const r of reviews) {
    const t = parseReviewTime(r, now)
    if (t && (!latest || t > latest)) latest = t
  }
  return { latest, returned: reviews.length }
}

/** Outcome for one requested place, given the place object the vendor returned (or undefined). */
export function classifyPlaceReviews(place: Record<string, unknown> | undefined, source: string, now = new Date()): ReviewEvidence {
  const base = { checkedAt: now, source }
  if (!place) return { ...base, status: "NO_REVIEWS_RETURNED", latestReviewAt: null, reviewsReturned: 0, detail: "PLACE_NOT_RETURNED" }
  const { latest, returned } = latestReviewTime(place.reviews_data, now)
  if (returned === 0) {
    const total = typeof place.reviews === "number" ? place.reviews : null
    return total === 0
      ? { ...base, status: "NO_REVIEWS_FOUND", latestReviewAt: null, reviewsReturned: 0 }
      : { ...base, status: "NO_REVIEWS_RETURNED", latestReviewAt: null, reviewsReturned: 0, detail: total === null ? "REVIEW_TOTAL_UNKNOWN" : "REVIEWS_EXIST_NONE_RETURNED" }
  }
  return latest ? { ...base, status: "FOUND", latestReviewAt: latest, reviewsReturned: returned } : { ...base, status: "NO_REVIEW_DATE", latestReviewAt: null, reviewsReturned: returned }
}

/**
 * Whether a stored check can be reused instead of paying again: successful
 * checks for `refreshDays`, failed/empty ones for `failedRetryHours` (so a
 * vendor outage isn't hammered by every job).
 */
export function storedReviewUsable(
  stored: { reviewCheckedAt: Date | null; reviewCheckStatus: string | null } | null | undefined,
  cfg: { reviewRefreshDays: number; reviewFailedRetryHours: number },
  now = new Date(),
): boolean {
  if (!stored?.reviewCheckedAt || !stored.reviewCheckStatus) return false
  const age = now.getTime() - stored.reviewCheckedAt.getTime()
  if (SUCCESSFUL_REVIEW_CHECKS.has(stored.reviewCheckStatus as ReviewCheckStatus)) return age <= cfg.reviewRefreshDays * 86400_000
  return age <= cfg.reviewFailedRetryHours * 3600_000
}
