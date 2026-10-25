# Outscraper-only discovery — migration guide

New business discovery uses **Outscraper (Google Maps search)** only. There are **no fallbacks**: if
Outscraper can't serve a campaign, the campaign is refused or ends with a clear error and the reserved
credits are released.

## What the code enforces

| Area | Behaviour |
|---|---|
| Installed adapters | `outscraper`, plus `local_cache` and `demo` (local/E2E only). `server/providers/registry.ts` |
| Retired sources | `yellowpages_eg`, `google_places`, `apify`, `serpapi_maps`, `geoapify`, `osm_overpass` — never eligible (`PROVIDER_RETIRED`), can't be enabled or routed to by admins. `server/providers/sources.ts` |
| Routing | Exactly the policy's named primary; the stored fallback chain is ignored and can't be set. `selectPrimary()` in `server/providers/routing.ts` |
| Old queued jobs / retries | Chain entries for retired sources are skipped (`PROVIDER_SKIPPED` / `PROVIDER_RETIRED`); retries build a fresh snapshot. |
| Cache | Re-serves only `outscraper` and `owner_import` records (never Yellow Pages). |
| History | Businesses, evidence, campaigns, purchased results, orders and exports are kept. Old rows keep their source label. |

## Outscraper protocol (verified against the official OpenAPI spec + SDK, 2026-10-25)

- `POST /google-maps-search` with `X-API-KEY`; `async: true` (API default) → `{ id, status: "Pending" }`,
  results via `GET /requests/{id}` (Pending / Success / Failure; 204 on failure; kept 4 h).
- Paging: `skipPlaces` (multiple of 20) + `organizationsPerQueryLimit` (SDK name); `dropDuplicates: true`.
- Requested fields only: name, address, phone, site, category/type/subtypes, coordinates, place_id/google_id,
  business_status, rating, reviews, verified. **No enrichments** are requested.
- The task id is stored in the job (`SearchJobEvent` type `PROVIDER_MEMO`): a worker retry or crash
  **resumes the same task** instead of submitting (and paying for) a new one.
- Errors: 401/403 wrong key, 402 payment issue (both non-retryable), 422 invalid params, 429 rate limit
  (retryable), 5xx (retryable). The API key never leaves the server and never appears in messages.

## Lead filters

| Filter | Support | Semantics |
|---|---|---|
| Category / keywords, governorate / city / district | Search query (server) | Part of the Outscraper query text. |
| Phone required / website required | Local, hard | Existing toggles. A valid phone format is not a working phone; a URL is not proof the business operates. |
| Minimum rating | Local — hard or preference | Source rating. Unknown passes unless "exclude unknown". |
| Minimum review count | Local, hard | Not a proxy for activity. |
| Business status (operational only) | Local, hard | Permanently closed is never delivered. |
| Owner-claimed listing (`verified`) | Local — hard or preference | Means the owner claimed the Google listing; not a contact verification. |
| Include / exclude terms | Local, hard | Matched on name + categories (Arabic-normalised). |
| Website preference | Local, preference | Only reorders each fetched page. |
| Email / contact enrichment | **Unavailable** | Paid add-on; merged fields not documented — not offered. |
| Source "business updated" date range | **Unavailable** | No such timestamp exists in the Maps search response. |

Outscraper's server-side `filters` parameter only works with `language` omitted or `en`; Gowasel searches in
Arabic, so filters are **local post-filters**. Excluded places are still billed by Outscraper, so a job with
local filters fetches at most `postFilterMaxFactor` × the requested count (admin setting, default 3) and
then ends with `FILTERS_TOO_STRICT`. Customers are only charged for delivered companies.

## Costs (outscraper.com/pricing)

Billed per **returned** place: first 500 places per 30 days free, then $3 / 1,000 (to 100k), then $1 / 1,000.
An empty search consumes one place (recorded that way). With no price configured, the provider runs in
**free mode** and stops at 480 places per 30 days. To go beyond, set the verified price in
`/admin/provider-costs` (e.g. `perRawRecord` 0.003 USD, FX rate) **and** daily/monthly/per-job spend caps.

## Production steps (owner)

1. Set `OUTSCRAPER_API_KEY` on **both** the web app and the worker (server-only env).
2. Dry run, then apply the data migration (no customer data is touched):
   `node node_modules/tsx/dist/cli.mjs scripts/providers-outscraper-only.ts` → review → `--apply`.
3. `/admin/providers` → Outscraper: record the rights review (Outscraper ToS + Google terms) and set
   permitted uses. **Export / reuse stay off until you decide** — the public site only promises export when
   the live source permits it.
4. Optional: configure the verified price + spend caps (see Costs) — otherwise free mode applies.
5. Health check in `/admin/providers`, then a tiny live check:
   `node node_modules/tsx/dist/cli.mjs scripts/outscraper-smoke.ts 3` (prints aggregates only; uses ≤3 free places).

## Lead validation

Status normalization, the three lead scores, optional review-recency checks (Google Maps Reviews endpoint,
off by default) and website reachability checks are documented in `docs/LEAD_VALIDATION.md`.
