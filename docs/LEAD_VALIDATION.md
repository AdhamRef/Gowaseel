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

Category 40 (exact, or a narrower/broader type of it such as fast food ↔ restaurants, 40 · source categories
didn't map, so the searched one was used, 25 · another type in the same group, e.g. bakeries for a restaurants
campaign, 25 `CATEGORY_RELATED` · different 5) ·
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
| `reviewRecencyEnabled` | **false** | Makes the review-date check *available*; each campaign opts in (research depth) |
| `reviewMaxChecksPerJob` | 20 | Places checked per campaign |
| `reviewsPerCheck` | 1 | Newest reviews requested per place (1–10; 0/unlimited is never sent) |
| `reviewRefreshDays` / `reviewFailedRetryHours` | 30 / 24 | Reuse stored results instead of paying again |
| `reviewFreeQuotaPerMonth` | 480 | Used while no review price is configured |
| `websiteCheckEnabled` | **false** | Makes the website check *available*; each campaign opts in |
| `websiteCheckRefreshDays` | 14 | |

Customer controls — see "Onboarding" below. Summary: status (allow unknown / operational only / include temporarily closed) · minimum activity
(`any` default / `medium` / `high`). Higher minimums count as post-filters, so the existing
`postFilterMaxFactor` cost cap applies.

## Review recency (Outscraper Google Maps Reviews)

Verified against the official OpenAPI spec (`GET /google-maps-reviews`, 2026-10-25): `query` takes a
place_id/google_id and is repeatable (batched), `limit=1`, `reviewsLimit` (0 = unlimited — never sent),
`sort=newest`, async task + `/requests/{id}`; each review carries `review_timestamp` (unix s) and
`review_datetime_utc`. The newest **valid** timestamp is used (the documented example isn't ordered).

Runs only when the admin enabled it, the campaign opted in (`checkReviewRecency`), and it can change the outcome: activity `uncertain` (or `medium` when the customer asked for
`high`), a place id exists, and no stored result is fresh. Outcomes are kept distinct: `FOUND`,
`NO_REVIEW_DATE`, `NO_REVIEWS_FOUND` (place says 0 reviews), `NO_REVIEWS_RETURNED` (place missing, or it has
reviews we didn't get), `FAILED`; `SKIPPED` (cap, free allowance, budget, rate limit) is never stored. A failed
or skipped check never rejects a lead. The task id is kept in the job memo, so a retry resumes it instead of
paying again.

## Expected enrichment cost

- **Reviews** (outscraper.com/pricing): first 500 reviews free, then $3 / 1,000 to 100k, $1 / 1,000 after; a
  place with no reviews still consumes one. Gomexo records `max(1, returned)` per place (upper-bound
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

## Onboarding (campaign builder)

One builder for every campaign (`components/dashboard-app/campaign-builder.tsx`), Outscraper as the only source:
what you sell → business type + keywords → Egypt / governorate / city / district → count, contact
requirements, advanced filters (collapsed by default) → review and start.

| Option | Kind | Notes |
|---|---|---|
| Phone required | condition | Format validity ≠ the number answers |
| Website: doesn't matter / preference / condition | preference or condition | `preferWebsite` only orders; `requireWebsite` excludes |
| Email required | **unavailable** | Shown disabled: the source returns no emails without a paid enrichment that isn't enabled |
| Status: operational + unknown (default) / operational only / include temporarily closed | condition | "Operational only" = `excludeUnknownStatus` (reason `STATUS_UNKNOWN_EXCLUDED`) |
| Evidence level: any / medium+ / strong | condition when > any | `minActivity` |
| Min rating, min reviews, owner-claimed, include/exclude words, exclude unknown | condition or preference | Unchanged (local post-filters) |
| Research depth: basic · + latest review date · + website check | separate check | Capability `reviewRecency` / `websiteCheck` = `ENRICHMENT` only when the admin enabled it (review dates also need Outscraper as primary); otherwise `UNSUPPORTED`, the option is disabled and a request using it is **refused**, never ignored |

**Business type** is one searchable list (`components/inputs/business-type-picker.tsx`, shadcn Popover +
Command, Arabic-normalized search) over the grouped catalog in `server/taxonomy/categories.ts`: ~160 types in
19 groups, each with an optional `parent` (one level). The 22 original keys are unchanged (stored on old
jobs/profiles). Anything not listed can be typed in as the customer's own words (`keywords`).

**Several types per campaign** (`categoryKeys`, up to 5, main one first; links `?types=a|b`): a business
matching (or narrower/broader than) any of them gets the full category score. Their keywords are mixed
(`hybridKeywords`: 1st of each type, then 2nd of each…), and the default is ~3 per type (min 5, max 15).
Changing the types keeps keywords the customer typed themselves. "Strongest" = our curated order per type
(main Arabic term, main English term, then common sub-kinds) — not measured search volume.

**Search keywords** (`searchTerms`, max 15, order kept, Arabic-normalized de-dupe) are the phrases sent to
Google Maps. Every type has 10–20 suggested phrases (its own terms + `server/taxonomy/keywords.ts`: Egyptian Arabic first, then the English names Google uses, covering its sub-kinds). Picking a type pre-fills the top 5 (`defaultSearchTerms`); the customer adds/removes
chips. Outscraper searches them **one after another**: a phrase pages until a short page, then the next phrase
starts (cursor `"<skip>"` for phrase 0 — the old format — or `"<i>:<skip>"`). Later phrases are only fetched
while the campaign still needs places, but each request bills ≥ 1 place and repeats across phrases are billed
before de-duplication. Keywords are part of the query hash only when present (old hashes unchanged), travel in
links as `?terms=a|b`, and in the public draft as `terms`. They are a search strategy, not a condition — they
don't change the match score.

The estimate returns `enrichment` (availability, per-campaign check cap, reviews per place, `extraCredits: 0`):
customers are not charged credits for checks, and no USD price is ever shown to them.

**No silent relaxation.** When a campaign ends short (`FILTERS_TOO_STRICT` / `INSUFFICIENT_COVERAGE`),
`server/validation/relax.ts` proposes one change per *active* hard condition, ranked by how many records it
excluded in that run (from the worker's `rejections` / `exclusions` metrics). The results page shows them; a
change applies only after the customer confirms, as a **new** campaign for the missing count (already-received
leads are never charged again). The finished campaign is never modified.

## Lead transparency (results)

The record panel (`components/dashboard-app/lead-quality.tsx`) has three visibly separate groups:
**from the source** (status + when reported, rating, review count, last fetch date — "not provided" when
missing), **Gomexo checks** (number-format check, website check, review-date check — each with result and
date, or "not run"), and **our assessment** (activity label, match, contactability, reasons). A latest-review
date appears only if it was actually retrieved.

## Admin quality report

`/admin/jobs/[id]` → "تقرير الجودة" (`GET /api/admin/quality/jobs/[id]`, ADMIN + OPERATOR), and
`/admin/quality` for recent campaigns. Per campaign and per batch (each source page / review request):
records returned, billed places, normalized, processed, duplicates removed, exclusions by reason, accepted by
evidence level and tier, % with phone / website / email / rating / review count / status, review batches /
requests / failures / outcomes / estimated billed reviews and cost, phone-format and website check outcomes,
records needing manual review (accepted `needs_review` + pending probable duplicates), and cost per accepted
lead **only when every priced cost event is vendor-reported** (Outscraper reports none, so it shows N/A).
Aggregates only: no names, phones, emails or addresses (tested).

## Calibration (manual review)

`/admin/quality`: draw a random sample of not-yet-reviewed items — delivered leads, or businesses excluded as
confirmed closed (`GET /api/admin/quality/sample`, **ADMIN only**, since it shows contact details for the manual
check and a Google Maps link). Record a judgement with a required reason (`POST /api/admin/quality/reviews`,
ADMIN only, audited): operating / closed / unknown, relevant, duplicate, contact usable. The prediction is
snapshotted **server-side**; each item is judged once (`LeadQualityReview.sampleKey` is unique).

The report (`GET /api/admin/quality/calibration`) shows false-closure rate, irrelevant rate, duplicate rate
(reviewed and pipeline), usable-contact rate, accepted leads per 100 EGP (estimate), observed operating rate per
evidence level, and relevance / usability above vs below the configured thresholds — each with n, a 95% Wilson
interval and a "small sample" flag below 30. It never changes thresholds and states that the rules are not
statistically calibrated.

## Localization

The app has no locale switch (`<html lang="ar" dir="rtl">`). New customer-facing copy lives in Arabic +
English dictionaries with identical keys (`content/copy/quality.ts`, `content/copy/lead-filters.ts`); the new
components take `locale` (default `ar`) and set `dir`/`lang`. English becomes visible once a locale switch
exists. Admin screens are Arabic only, like the rest of the admin console.
