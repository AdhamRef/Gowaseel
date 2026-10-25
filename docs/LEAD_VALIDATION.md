# Lead validation — scoring rules

Goal: fewer closed, irrelevant, unusable or duplicate leads **without** rejecting real businesses just because
their Google Maps listing is quiet. Outscraper is the only business-data source.

Code: `server/validation/` (rules), `server/providers/adapters/outscraperReviews.ts` (review recency),
`server/discovery/processJob.ts` (worker wiring). Tests: `tests/unit/lead-validation.test.ts`,
`tests/integration/lead-validation.test.ts`.

## Three separate scores (never combined)

| Score | Stored on | Meaning |
|---|---|---|
| `matchScore` 0–100 | `SearchResult` (per campaign) | Fit with the requested category, area and keywords |
| `activityConfidence` (state) | `Business` + snapshot on `SearchResult` | How much evidence supports that the business operates now |
| `contactabilityScore` 0–100 | `Business` + snapshot on `SearchResult` | How usable/verified its contact channels are |

Reasons are stored with every score (`SearchResult.validation`, `Business.validationEvidence`) and shown to the
customer in the record panel. These are **transparent initial rules, not calibrated probabilities**.

## Business status

Outscraper's documented `business_status` → provider-independent `Business.operatingStatus`:
`operational` · `temporarily_closed` · `permanently_closed` · `unknown`. A missing or unrecognised value is
`unknown` — never closed. When a fresh fetch omits the status, an earlier stored report (with its own,
older `operatingStatusAt`) is used; otherwise it stays unknown.

## Activity confidence

Signals: provider status (primary) · newest review date, if actually retrieved · listing engagement
(review count ≥ 5 — rating and review count are **one** signal) · website reachable (weak).

| Status | Rule | State |
|---|---|---|
| permanently closed | reported in the last `statusMaxAgeDays` (30), no review in the last 30 days | `confirmed_closed` |
| permanently closed | report older than that, or contradicted by a review ≤ 30 days old | `needs_review` |
| temporarily closed | always (a recent review does **not** override it) | `needs_review` |
| operational (current) | + review ≤ `reviewRecentDays` (365) | `high_confidence` |
| operational (current) | + engagement **and** reachable website | `high_confidence` |
| operational | otherwise (including old, missing or failed review checks) | `medium_confidence` |
| unknown | + recent review | `medium_confidence` |
| unknown | otherwise | `uncertain` |

Missing evidence never subtracts anything. An old or missing review is recorded (`LATEST_REVIEW_OLD`) and
never used as evidence of closure. Only `confirmed_closed` can close a record.

## Contactability (max 100)

| Channel | Points | Note |
|---|---|---|
| Phone valid by number plan (libphonenumber) | 35 (+5 for a 2nd valid number) | **Syntax only** — `connectivity` and `whatsapp` stay `NOT_VERIFIED`; no dialing/HLR/WhatsApp lookup exists |
| Website reachable | 30 | SSRF-safe homepage GET |
| Website present, not checked or inconclusive | 18 | Timeout, 401/403/429, robots, 5xx = inconclusive |
| Website invalid URL / domain not found / unsafe target | 0 | The website isn't usable; says nothing about the business |
| Email | 20 | Syntax only |
| Social profile | 10 | |

Line type (`mobile` / `landline` / `hotline`) comes from the Egyptian number plan; anything ambiguous is
`unknown`. Stored per number in `Business.phoneChecks`.

## Match (max 100)

Category 40 (exact 40 · source categories didn't map, so the searched one was used, 25 · different 5) ·
location 40 (address outside the governorate 0 · address unresolved, search area assumed 20 · city/district
mismatch 0 for that part) · keywords 20 (found in name/categories 20 · not found 10 — the source still returned
it for those keywords).

## Delivery decision

Excluded (never charged; counted by reason in job metrics and shown in the campaign page):
`PERMANENTLY_CLOSED` (only `confirmed_closed`; the record is still persisted and marked `CLOSED` for history
and deduplication) · `TEMPORARILY_CLOSED` (unless the customer ticks "include temporarily closed") ·
`ACTIVITY_BELOW_MIN` (customer's `minActivity`) · `MATCH_BELOW_MIN` / `CONTACTABILITY_BELOW_MIN` (admin minimums,
default 0 = off).

Everything else is delivered. `qualityTier = LOWER_CONFIDENCE` when activity is `uncertain`/`needs_review` or
match < `lowMatchThreshold` (50); otherwise `PRIMARY`. Within each page, PRIMARY leads are delivered first.
Existing protections are unchanged: a business the customer already received is never delivered or charged
again; probable duplicates are not delivered twice in one campaign.

## Configurable thresholds (`/admin/settings` → search)

| Key | Default | |
|---|---|---|
| `statusMaxAgeDays` | 30 | A source status older than this is not "current" |
| `reviewRecentDays` | 365 | A newer review is "recent" |
| `lowMatchThreshold` | 50 | Below → lower-confidence group |
| `minMatchScore` / `minContactabilityScore` | 0 / 0 | Hard minimums (0 = nobody excluded by score) |
| `reviewRecencyEnabled` | **false** | Paid review checks |
| `reviewMaxChecksPerJob` | 20 | Places checked per campaign |
| `reviewsPerCheck` | 1 | Newest reviews requested per place (1–10; 0/unlimited is never sent) |
| `reviewRefreshDays` / `reviewFailedRetryHours` | 30 / 24 | Reuse stored results instead of paying again |
| `reviewFreeQuotaPerMonth` | 480 | Used while no review price is configured |
| `websiteCheckEnabled` | **false** | SSRF-safe reachability check |
| `websiteCheckRefreshDays` | 14 | |

Customer controls (campaign builder → advanced filters): include temporarily closed · minimum activity
(`any` default / `medium` / `high`). Higher minimums count as post-filters, so the existing
`postFilterMaxFactor` cost cap applies.

## Review recency (Outscraper Google Maps Reviews)

Verified against the official OpenAPI spec (`GET /google-maps-reviews`, 2026-10-25): `query` takes a
place_id/google_id and is repeatable (batched), `limit=1`, `reviewsLimit` (0 = unlimited — never sent),
`sort=newest`, async task + `/requests/{id}`; each review carries `review_timestamp` (unix s) and
`review_datetime_utc`. The newest **valid** timestamp is used (the documented example isn't ordered).

Run only when it can change the outcome: activity `uncertain` (or `medium` when the customer asked for
`high`), a place id exists, and no stored result is fresh. Outcomes are kept distinct: `FOUND`,
`NO_REVIEW_DATE`, `NO_REVIEWS_FOUND` (place says 0 reviews), `NO_REVIEWS_RETURNED` (place missing, or it has
reviews we didn't get), `FAILED`; `SKIPPED` (cap, free allowance, budget, rate limit) is never stored. A failed
or skipped check never rejects a lead. The task id is kept in the job memo, so a retry resumes it instead of
paying again.

## Expected enrichment cost

- **Reviews** (outscraper.com/pricing): first 500 reviews free, then $3 / 1,000 to 100k, $1 / 1,000 after; a
  place with no reviews still consumes one. Gowasel records `max(1, returned)` per place (upper-bound
  estimate) as `enrichmentCalls` on a cost event with `note = "google-maps-reviews"` (`rawCount = 0`, so it never
  eats the places allowance). With defaults: ≤ 20 reviews per campaign → ≤ $0.06 per campaign after the free
  tier; free mode covers ~480 checked places a month.
- To go beyond the free allowance set Outscraper's `perEnrichmentCall` = **0.003** USD in
  `/admin/provider-costs` (plus the existing spend caps — review spend counts against the same caps).
- **Website checks**: no vendor cost; ≤ 2 small GETs per site (robots.txt + homepage, 64 KB / 5 s each).

## Migration

Additive, optional Prisma fields only (MongoDB: no data migration, no new indexes — `prisma db push` is not
needed; deploy runs `prisma generate` with the build). Old businesses/results have null validation fields: they show
"delivered before validation" and are treated as `unknown` / `uncertain` when served from the cache.
