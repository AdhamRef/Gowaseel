import { createHash } from "crypto"
import { ProviderError, type ProviderContext } from "../types"
import { classifyPlaceReviews, type ReviewEvidence } from "../../validation/reviews"
import { OUTSCRAPER_ENV_KEY, call, parseOutscraperResponse, runOutscraperTask } from "./outscraper"

/**
 * Outscraper — Google Maps Reviews, used ONLY to read the newest review date
 * of places we already found (review recency evidence; off by default).
 *
 * Protocol (official OpenAPI spec app.outscraper.cloud/api-docs-data.json,
 * GET /google-maps-reviews, checked 2026-10-25):
 *  - `query` accepts a place_id / google_id and may be repeated (batch up to 1000).
 *  - `limit` = places per query (1: the place itself).
 *  - `reviewsLimit` = reviews per place; 0 means UNLIMITED — never sent.
 *  - `sort=newest` puts the latest reviews first.
 *  - each place carries `place_id`, `google_id`, `reviews` (total count) and
 *    `reviews_data[]` with `review_timestamp` (unix s) / `review_datetime_utc`.
 *  - async=true (default) → 202 + /requests/{id}, same as the search endpoint.
 *
 * Billing (outscraper.com/pricing): per returned review — first 500 reviews
 * free, then $3 / 1,000 (to 100k), $1 / 1,000 after. "In case no reviews were
 * found ... the request will consume the usage of one review": we count
 * max(1, returned) per requested place, an upper-bound estimate.
 */

export const REVIEWS_COST_NOTE = "google-maps-reviews"
/** Hard ceiling on reviews per place: we only need the newest one. */
export const MAX_REVIEWS_PER_PLACE = 10

export interface ReviewFetchResult {
  byId: Map<string, ReviewEvidence>
  requests: number
  /** Estimated billed reviews (see header). */
  billedReviews: number
}

export function reviewsPerPlace(n: number): number {
  return Math.max(1, Math.min(MAX_REVIEWS_PER_PLACE, Math.floor(n) || 1))
}

export function buildReviewsQuery(ids: string[], perPlace: number): string {
  const params = new URLSearchParams()
  for (const id of ids) params.append("query", id)
  params.set("limit", "1")
  params.set("reviewsLimit", String(reviewsPerPlace(perPlace)))
  params.set("sort", "newest")
  params.set("ignoreEmpty", "false")
  params.set("language", "ar")
  params.set("region", "EG")
  params.set("async", "true")
  return params.toString()
}

/** Match returned places back to the identifiers we asked for. */
export function matchReviewPlaces(ids: string[], places: Record<string, unknown>[], now = new Date()): Map<string, ReviewEvidence> {
  const out = new Map<string, ReviewEvidence>()
  for (const id of ids) {
    const place = places.find((p) => p.place_id === id || p.google_id === id || p.query === id)
    out.set(id, classifyPlaceReviews(place, "outscraper:google-maps-reviews", now))
  }
  return out
}

export async function fetchLatestReviews(ids: string[], ctx: ProviderContext, opts: { perPlace: number; now?: Date }): Promise<ReviewFetchResult> {
  const key = ctx.getSecret(OUTSCRAPER_ENV_KEY)
  if (!key) throw new ProviderError(`${OUTSCRAPER_ENV_KEY} not configured`, "CONFIG", false)
  const unique = [...new Set(ids)].sort()
  if (!unique.length) return { byId: new Map(), requests: 0, billedReviews: 0 }
  const qs = buildReviewsQuery(unique, opts.perPlace)
  const memoKey = `outscraper-reviews:${createHash("sha1").update(qs).digest("hex").slice(0, 16)}`
  const { body, requests } = await runOutscraperTask(ctx, key, memoKey, () =>
    call(ctx, `/google-maps-reviews?${qs}`, { method: "GET", timeoutMs: ctx.config.timeoutMs }, key),
  )
  const byId = matchReviewPlaces(unique, parseOutscraperResponse(body), opts.now)
  const billedReviews = [...byId.values()].reduce((n, r) => n + Math.max(1, r.reviewsReturned), 0)
  return { byId, requests, billedReviews }
}
