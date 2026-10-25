# Provider rights checklist

Complete this **per provider** before setting its rights status to APPROVED in `/admin/providers`. Record the answers and the review date in the provider's *rights notes*. A vendor's technical availability is **not** a license.

| # | Question | Evidence to keep |
|---|---|---|
| 1 | What is the original source of the data (Google Maps, own crawl, licensed directory, government registry)? | Vendor docs/contract |
| 2 | Does the vendor's ToS allow **commercial use**? | ToS URL + date |
| 3 | Does it allow **storing** results, for how long, and which fields? | Clause |
| 4 | Does it allow **reselling / redistributing / exporting** to our customers? | Clause |
| 5 | Does the original source's terms (e.g. Google Maps Platform) restrict caching/export regardless of the vendor? | Clause |
| 6 | Attribution / display requirements? | Clause |
| 7 | Does it include personal data (owner names, personal phones/emails)? Lawful basis under Egypt's Personal Data Protection Law (151/2020)? Minimization? | Legal opinion |
| 8 | Deletion / opt-out obligations and how we honour them (suppression list) | Process |
| 9 | Billing model (per run/query/record/event, minimums), currency, current price — **verified from the vendor's billing page/invoice** | Screenshot/invoice |
| 10 | Rate limits and acceptable use (no CAPTCHA bypass, no proxy evasion) | Clause |

## How answers map to configuration

| Finding | Set |
|---|---|
| Display only | `permittedUses: [DISPLAY]` (records cannot be exported or re-served from cache) |
| Storage allowed for N days | `freshnessDays ≤ N`, evidence retention via adapter/admin |
| Export/resale allowed | add `EXPORT` |
| Re-serving to other customers allowed | add `REUSE` (enables the local cache provider to reuse it) |
| Unclear | keep `UNREVIEWED` (ineligible) or `RESTRICTED` (display-only) |
| Prohibited | `BLOCKED` |

## Installed adapters — current assessment (owner must confirm)

| Adapter | Default state | Notes |
|---|---|---|
| `local_cache` | Enabled | Re-serves only records whose evidence permits REUSE (e.g. owner-imported licensed data) |
| `demo` | Enabled | Fictitious data, labeled; never charges in production |
| `outscraper` | Disabled, UNREVIEWED, DISPLAY | Google-Maps-derived. The ONLY discovery source. Protocol verified 2026-10-25 against the official spec/SDK (`POST /google-maps-search`, async + `/requests/{id}`) — see docs/OUTSCRAPER_MIGRATION.md. Rights review still required before export/reuse |
| `apify` (compass/crawler-google-places) | Disabled, UNREVIEWED, DISPLAY | Pay-per-event; contacts/social add-ons intentionally not requested |
| `google_places` | Disabled, RESTRICTED | Official API; display-only, attribution, short retention; code prevents EXPORT/REUSE |

**Recommendation:** for resale-grade lists, prefer owner-supplied/licensed data via `/admin/data` import (requires a written license declaration) and treat Google-derived sources as display/research only until counsel confirms otherwise.
