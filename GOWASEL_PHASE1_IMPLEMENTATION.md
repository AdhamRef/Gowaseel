# Gowasel Phase 1 — AI-Assisted B2B Prospecting

Source brief: "CLAUDE CODE — GOWASEL PHASE 1 TRANSFORMATION" (owner, 2026-10-21).
Status legend: **Not started** · **In progress** · **Completed** · **Blocked**

## Stage 1 — Repository audit (Completed)

The Oct 2026 build (see `IMPLEMENTATION_STATUS.md`) already provided most of the platform. Phase 1 reuses it rather than rebuilding:

| Brief area | What already existed | Reused as |
|---|---|---|
| Auth / roles | NextAuth credentials + Google, roles re-read from DB per request (`server/http.ts`) | as-is |
| Credits | Atomic wallet + immutable idempotent ledger, reserve → capture/release | extended with AI-insight and deep-research units |
| Lead generation | `SearchJob` + worker, cache-first, settlement only for delivered records | **SearchJob = campaign**; AI is a separate phase after scraping |
| Providers | Adapter registry: Yellow Pages EG, Outscraper, Apify, Google Places, OSM, Geoapify, SerpApi, demo; routing modes, fallback chain, kill switch, spend caps, circuit breaker, rate limits, cost events, admin console | as-is + runtime "disabled" check + YP profile details |
| Normalization / dedup | EG phone E.164, Arabic/English names, URL/domain, categories, conservative identity resolution + merge review queue | as-is + in-campaign suppression of probable duplicates |
| Data completion | Robots-aware, SSRF-safe homepage enrichment | extended into quota-controlled **deep research** |
| Payments | Vodafone Cash manual checkout, screenshot validation, admin approval exactly-once | packages now also grant AI / research allowances |
| Packages, exports, admin, background jobs | `CreditPackage` + admin page; CSV/XLSX exports; admin console; BullMQ + Mongo poller | extended |

Brief → existing routing modes: AUTO = `AUTO_BALANCED` / `CHEAPEST_ELIGIBLE` / `QUALITY_FIRST`; "Yellow Pages only" / "Outscraper only" = `MANUAL_PRIMARY` with that primary and no fallback; FALLBACK = `MANUAL_PRIMARY` + fallback chain.

## Stage 2 — Architecture (Completed)

- **Campaign = `SearchJob`** + `productMode` (`BASIC` | `AI_PROSPECTING`), `businessProfileId`, `campaignName`, `offerOverride`, and an independent AI lifecycle (`aiStatus` PENDING → RUNNING → COMPLETED / PARTIAL / FAILED / SKIPPED).
- **Units**: one wallet, three balances — lead credits (existing), `aiAvailable/aiReserved`, `researchAvailable/researchReserved` — one ledger (`CreditTransaction.unit`; missing = LEAD so old rows stay valid). Reserved at campaign creation in the same transaction as lead credits; settled exactly once by the AI phase.
- **AI engine** (`server/ai/`): OpenAI Chat Completions over `fetch` (no new dependency), strict JSON schema + Zod validation, guardrails (invented problems / intent / metrics / fake research are rejected, unsupplied URLs stripped), batching with per-lead ID validation and single-lead retry, fingerprint cache scoped to customer + offer + business facts + model + prompt version, per-campaign / daily / monthly AI budgets, admin-configured token prices. Phones and emails are never sent to the model.
- **No key / AI disabled** → AI campaigns are refused up front (Basic still works); an outage mid-campaign → results kept, undelivered AI units released. Demo campaigns get a labelled template ("تجريبي"), never an API call.
- **Background**: same worker; AI phase runs right after scraping settles; the poller also picks up pending / stalled AI phases (lock + expiry, idempotent resume).

## Stage 3 — Backend foundation (Completed)

| Task | Status |
|---|---|
| Prisma: `BusinessProfile`, campaign fields on `SearchJob`, `OpportunityInsight`, `AiUsageEvent`, wallet units, package allowances, order allowance snapshot, `SearchResult.prospectStatus` | Completed (additive only — all new fields optional) |
| Wallet: unit-aware reserve/capture/release + per-unit reconciliation | Completed |
| Business profile service + API (`/api/profiles`, ownership-scoped, archive instead of delete) | Completed |
| Campaign creation: AI mode, AI/research reservation, server-side package limits, AI availability check | Completed |
| In-campaign duplicate suppression (review candidates not delivered twice, both orders) | Completed |
| Runtime skip of providers disabled after a job was queued | Completed |
| Payment approval grants AI/research allowances (exactly once, snapshotted on the order) | Completed |
| Package seeds: Starter 299 / Growth 599 / Pro 999 EGP (editable) | Completed |

## Stage 4 — AI features (Completed)

| Task | Status |
|---|---|
| AI config schema + defaults (`AdminConfig` key `ai`, disabled by default) | Completed |
| OpenAI client (timeout, typed errors, retry policy, token usage), cost from configured prices | Completed |
| Prompt (Egyptian Arabic, strict rules) + JSON schema + Zod validation + guardrails | Completed |
| Batching, leadRef validation, salvage of partly-valid batches, single-lead retry, fingerprint cache | Completed |
| AI phase in worker: claim/lock, budgets, idempotent resume, exactly-once unit settlement, notifications | Completed |
| Deep research (homepage + one same-site contact/about page, robots-aware, quota-limited) | Completed |
| Yellow Pages optional profile-page extraction (opt-in env flag, only when website missing, capped, cached) | Completed |

## Stage 5 — Customer experience (Completed)

| Task | Status |
|---|---|
| Business onboarding wizard (`/dashboard/onboarding`, 4 steps, only 2 required fields, skippable) | Completed |
| Profiles page (`/dashboard/profile`: multiple profiles, edit, archive, start campaign) | Completed |
| Campaign wizard (`/dashboard/campaigns/new`: sell → who → where → how many → mode → live quote → start) | Completed |
| Progress: AI-phase strip + AI settlement section in the table's details panel | Completed |
| Results: Opportunity / Approach / status columns; lead panel with Why / Opportunity / How to approach (editable, copy, restore) / Evidence (observed vs inferred) / limitations | Completed |
| Lightweight prospect status (saved / contacted / interested / not interested) | Completed |
| Saved leads screen (`/dashboard/prospects`) | Completed |
| Exports with AI columns, status, date collected; package export permission enforced server-side | Completed |
| Credits page: AI/research balances; package cards show allowances | Completed |
| Landing page: new positioning, illustrative (labelled) product demo, honest AI FAQ | Completed |

## Stage 6 — Admin experience (Completed)

| Task | Status |
|---|---|
| `/admin/ai`: key status (never the key), usage, cost, failures, versioned config (model, prices, budgets, limits, deep research, demo mock) | Completed |
| Package editor: AI insights, deep research, export permission | Completed |
| Overview: credits sold/consumed, AI analyses, scraping + AI cost, cost per delivered lead, avg cost per campaign | Completed |
| Provider management (enable, priority, credentials env var, costs, caps, timeouts, retries, health, routing modes) | Completed (pre-existing) |

## Stage 7 — Testing

| Task | Status |
|---|---|
| Unit: AI schema, guardrails, fingerprints, prompt privacy, OpenAI client error mapping, cost math, research extraction, Scenario E identity, YP profile extraction | Completed — 129 unit tests pass |
| Integration (real in-memory MongoDB replica set, mocked vendors + mocked OpenAI): scenarios A, B, D, E, F, H, I, J; payment approval grants AI units exactly once (G) | Completed — see summary for the run results |
| Typecheck (4 chunks) and ESLint on all changed files | Completed — 0 errors |
| Browser QA / E2E | Not started — needs a disposable environment (owner's dev server runs against production) |

## Stage 8 — Documentation (Completed)

README (Phase 1 overview, AI setup), `.env.example` (`OPENAI_API_KEY`, Yellow Pages profile flags), this checklist.

## Owner actions before enabling AI in production

1. `npx prisma db push` on the production DB (snapshot first) — adds collections/indexes only. Then `npm run db:seed` creates the three new packages (existing packages are untouched).
2. Set `OPENAI_API_KEY` on the web **and** worker hosts.
3. In `/admin/ai`: confirm the model name and enter your vendor's current input/output token prices and USD→EGP rate, set budgets, then enable.
4. Review the package prices/allowances in `/admin/packages` (owner's proposal, not validated profitability).
5. Optional: `YELLOWPAGES_PROFILE_DETAILS=1` — only after the Yellow Pages rights decision (`docs/FREE_SOURCES.md`).
