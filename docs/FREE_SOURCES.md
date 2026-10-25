# Free data sources

> **Superseded (2026-10-25):** new business discovery now uses Outscraper only. Yellow Pages, Google Places, Apify,
> SerpApi, Geoapify and OpenStreetMap are **retired** (kept installed nowhere; their stored records stay for purchase
> history). See docs/OUTSCRAPER_MIGRATION.md. The rest of this page is kept for history.

Gowasel can discover businesses from several sources that are free, or free up to a monthly/daily allowance.
They run in **free mode**: as long as no price is configured for the source in `/admin/provider-costs`,
the worker checks recorded usage before **every** call and stops using the source before the vendor's
free allowance is used up, then continues with the next source in the routing chain. No money can be
spent in free mode. Setting a price switches the source to paid mode (normal spend caps apply).

Code: `server/providers/freeTier.ts` (guard), `server/providers/adapters/*` (sources),
`server/providers/geocode.ts` (shared geocoder).

## The sources

| Source (key) | Cost | Free allowance (vendor) | Gowasel free-mode quota | Key needed | Data rights (default) |
|---|---|---|---|---|---|
| OpenStreetMap / Overpass (`osm_overpass`) | Free, open data | Public servers are shared: "<10,000 queries/day" in total; for regular automated use "divide by 100" | 100 requests/day | No | ODbL: display + export with attribution |
| Geoapify Places (`geoapify`) | Free tier | 3,000 credits/day (1 credit per 20 places) | 550 requests/day (≤5 credits each) | `GEOAPIFY_API_KEY` | Display + cache (review export) |
| SerpApi Google Maps (`serpapi_maps`) | Free tier | 250 searches/month (20 places each) | 240 requests/month | `SERPAPI_API_KEY` | Display only (scraped Google content) |
| Outscraper (`outscraper`) | Free tier | First 500 places/month | 480 records/month | `OUTSCRAPER_API_KEY` | Display only |
| Apify Google Maps crawler (`apify`) | Free tier | $5 platform credit/month (≈1,000 places with this actor) | 900 records/month | `APIFY_TOKEN` | Display only |
| Google Places API (`google_places`) | Free tier | Text Search Enterprise: 1,000 requests/month | 950 requests/month | `GOOGLE_PLACES_API_KEY` | Display only, attribution required |
| Egypt Yellow Pages (`yellowpages_eg`) | Free (direct scraping) | — (no vendor) | 3,000 requests/day (politeness cap) | No | **Terms: personal/non-commercial only without written permission** |

Free allowances are the vendors' published figures as of October 2026 — **verify on each pricing page
before relying on them** (linked in the admin provider card). Quotas are counted per UTC day/month from
our own cost events and set slightly below the vendor limit as a safety margin. Override any quota with
`PROVIDER_QUOTA_<KEY>_PER_DAY` / `PROVIDER_QUOTA_<KEY>_PER_MONTH` (key upper-cased, e.g. `PROVIDER_QUOTA_GEOAPIFY_PER_DAY`).

Also free and already built in: **website enrichment** (admin setting `enrichmentEnabled`) reads each
business's own homepage — robots.txt-aware — for same-domain emails and social links.

## Notes per source

- **OpenStreetMap / Overpass** — no key. Coverage of Egyptian businesses varies a lot by area and contact fields
  are often missing. The public Overpass servers are a community resource and *not* meant as a commercial
  backend; Gowasel tries several public mirrors in turn (`OVERPASS_URL` can list your own, comma-separated).
  For real volume, self-host Overpass and raise `PROVIDER_QUOTA_OSM_OVERPASS_PER_DAY`.
  ⚠️ During development (Oct 2026) the public servers were unreachable from the dev machine's network
  (TLS handshake blocked to overpass-api.de; queries timed out on the mirrors). Test from the production server.
- **Geoapify** — same OpenStreetMap data behind a reliable API; the most practical free OSM route.
  Sign up at <https://myprojects.geoapify.com> (no card).
- **SerpApi** — Google Maps results (good coverage, phone + website). Small free allowance; identical
  requests within an hour are served from SerpApi's cache for free.
- **Geocoding** — areas are resolved with Nominatim (OpenStreetMap) at ≤1 request/second with caching;
  governorate centres are built in. Set `NOMINATIM_EMAIL` (usage policy) or `NOMINATIM_URL` for your own instance.

## Egypt Yellow Pages (`yellowpages_eg`) — direct scraper

Free (no vendor, no key), strong Egyptian coverage with **verified phone numbers** (mobiles, landlines,
hotlines), websites where listed, addresses and categories. Code: `server/providers/adapters/yellowPages.ts`.

> ⚠️ **Legal:** the site's Terms & Conditions say the content may be used only *"for your own personal,
> non-commercial or educational use"* and anything else needs *"prior written permission"* from
> Egypt Yellow Pages Ltd. — otherwise they threaten legal action. Get written permission (or a data
> licence) before using it commercially or exporting it. The provider ships **disabled, UNREVIEWED and
> DISPLAY-only**; whoever enables it records that decision in the rights review.

How it works (verified against the live site, Oct 2026):
- Location → the site's own place id via `/ar/suggestPlace/{name}` (district → city → governorate, with
  Arabic spelling variants such as المعادي/المعادى; cached).
- Category → exact Yellow Pages categories (`YP_CATEGORIES`, e.g. restaurants → «مطاعم»,
  software → «برمجة» + «كمبيوتر انظمة متكاملة وحلول»); free-text keywords use the site search.
- Listing pages `/ar/category/{place}-{category}/{placeId}/p{n}` (20 per page) are parsed for name,
  address, categories, website, company id; phones come from `/ar/getPhones/{id}/false`, fetched only
  for the rows actually returned. Emails are not published (contact form only) → use website enrichment.
- Politeness: honest User-Agent, robots.txt checked at runtime, ≥700 ms between requests
  (`YELLOWPAGES_MIN_INTERVAL_MS`), stops immediately on 403/429, 3,000 requests/day cap
  (`PROVIDER_QUOTA_YELLOWPAGES_EG_PER_DAY`). ~20 rows ≈ 21 requests ≈ 15 s.
- The site's Cloudflare rejects Node's built-in `fetch` by fingerprint, so this adapter uses a plain
  `node:https` transport (`server/net/nodeHttps.ts`).
- If the site changes its HTML, the parser tests (`tests/unit/yellowpages.test.ts`) show the expected
  structure; a health check from `/admin/providers` confirms the site is reachable.

To enable (after the legal decision): `npm run db:seed` → `/admin/providers` → Yellow Pages → rights
review → enable → add it to the routing chain.

## Outscraper (Google Maps) — setup checklist

1. Create an account at <https://app.outscraper.com>, copy the API key from **Profile → API**, and set
   `OUTSCRAPER_API_KEY=` in the server environment. Restart the web app and the worker.
2. Verify the key and see real data (costs a few of the 500 free places):
   `node node_modules/tsx/dist/cli.mjs scripts/outscraper-smoke.ts 5 restaurants cairo cairo-city nasr-city`
3. `/admin/providers` → Outscraper: record the rights review, keep the cost model **empty** (free mode =
   max 480 places/month), set *max records per request* 100 and *timeout* 120000 ms, enable it.
4. Routing: make `outscraper` the primary (keep `demo` out of the chain for real searches).
5. Run a small search from the app; the provider card shows the free-quota bar filling up.

Protocol notes: `POST /google-maps-search` (official SDK shape), three API hosts tried in turn on
network failures, async tasks polled at `/requests/{id}`. Results are Google Maps content → display-only
until the rights review allows more.

## Turning a source on

1. Add the API key (if any) to the server's environment and restart the web app **and** the worker.
2. Make sure the provider row exists: new installs get it from the seed (`npm run db:seed`, create-only,
   never overwrites admin edits). Existing databases: run the same seed once.
3. In `/admin/providers`, open the source:
   - complete the rights review (set status to Approved or Restricted, keep the permitted uses conservative);
   - keep the cost model empty → the card shows **«وضع مجاني»** and the free-quota bars;
   - enable it.
4. Put it in the routing chain (`/admin/providers` → routing): e.g. primary `geoapify`, fallbacks
   `serpapi_maps`, `osm_overpass`. Run a small benchmark first.
5. Watch the free-quota bars on the provider card. When a quota runs out the job continues with the next
   source and logs `FREE_QUOTA_STOP`.
