# Architecture & data flow

## Processes

```
Browser ──HTTPS──► Next.js web (app/, app/api/*)            ──► MongoDB (replica set)
                       │  enqueue (BullMQ)                       ▲
                       ▼                                         │
                    Redis ◄──── consume ──── Worker (worker/index.ts) ──► Discovery providers
                                              │  poll QUEUED / reap stale RUNNING   (vendor APIs, server-side only)
                                              └─ retention sweep (hourly)
Private object storage (S3/R2 or local) ◄── payment screenshots, exports
```

- **Web never runs discovery.** It validates, quotes, reserves credits, creates the job, enqueues, and serves results.
- **Worker** is a separate long-lived Node process. With `REDIS_URL` it consumes BullMQ (`search-jobs`, 3 attempts, exponential backoff). It *always* also polls MongoDB for `QUEUED` jobs and re-queues `RUNNING` jobs whose lock expired, so a lost enqueue / Redis outage / crashed worker cannot strand a reservation. Claiming is an atomic conditional update, so duplicate delivery cannot double-process.
- **MongoDB is the source of truth.** Prisma interactive transactions (replica set required) wrap every money movement; `withTransaction` retries write conflicts.

## Credits (server/credits/wallet.ts)

`Wallet{availableCredits, reservedCredits}` + immutable `CreditTransaction` ledger. Each change = conditional atomic wallet update (guards against negatives) + ledger row with a **unique `idempotencyKey`**, in one transaction. Replays are no-ops. Invariant (tested, also visible per user in admin): `available == Σ amount`, `reserved == Σ reservedDelta`.

Keys: `job:{id}:reserve|capture|release`, `unlock:{resultId}`, `fulfill:{orderRef}:credits|course-credits`, `adjust:{uuid}`.

## Search job lifecycle (server/search/service.ts, server/discovery/processJob.ts)

1. **Canonicalize** (`server/search/query.ts`): taxonomy-validated governorate/city/district + category (Arabic/English synonyms, Arabic normalization). Unknown geo is rejected, never widened.
2. **Quote** (`/api/search/estimate`): max charge = requested × creditsPerRecord (admin-configurable). Preview mode uses trial slots instead.
3. **Create** (`POST /api/search/jobs`, `Idempotency-Key` required): build an immutable **provider snapshot** (routing policy + each provider's config/cost/caps/version) → in one transaction create the job and reserve credits. Per-user active/daily caps, kill switch.
4. **Worker** claims → for each provider in the snapshot chain (permitted cache/licensed DB first, then primary, then fallbacks):
   circuit breaker → cancel check → heartbeat → **budget check of the projected call cost against per-job/daily/monthly/global EGP ceilings** → provider rate limit → `search()` with timeout + retries w/ jitter → normalize → suppression → qualify → identity resolution/persist with field evidence → deliver unique records (dedupe within job and against what the user already received) → record a `ProviderCostEvent`. Early stop at requested count.
5. **Finalize exactly once** (conditional status transition in a transaction): charge = Σ delivered `chargedCredits` (≤ reserved), capture it, release the rest. Status `COMPLETED` / `PARTIAL` (honest reason: coverage, budget, provider error) / `FAILED` / `CANCELLED`.

State machine: `QUEUED→RUNNING|CANCELLED|FAILED`, `RUNNING→COMPLETED|PARTIAL|FAILED|CANCELLED|QUEUED(requeue)`; terminal states are final (`server/search/state.ts`).

## Data model highlights

- `Business` has an internal stable `uid` (UUID); identity is never derived from phone/name alone.
- `BusinessExternalId(source, externalId)` unique — reliable vendor ids only. `BusinessIdentifier` (phone/domain) is *non-unique* (branches share them).
- Identity resolution (`server/discovery/identity.ts`): exact external id → multi-signal score (name tokens, phone, domain, category, distance/district); auto-merge only above a conservative threshold with location agreement; distinct branches (>300 m, different district/city) never merge; ambiguous → `BusinessMergeCandidate` for admin review.
- `BusinessEvidence` per field: source, capturedAt, confidence, `permittedUses` (DISPLAY/EXPORT/REUSE/CACHE), `expiresAt`. **Exports include a value only if a non-expired evidence row permits EXPORT.** Display-restricted sources (Google Places) are capped to DISPLAY regardless of admin settings.
- Optional fields are never `@unique` (MongoDB treats missing values as duplicate nulls) — separate collections enforce uniqueness instead (`VerifiedTransferReference`, `BusinessExternalId`).

## Payments (server/payments/*)

Manual Vodafone Cash only. Order snapshots price/credits/destination/recipient/instructions at creation. Proof upload: magic-byte sniffing (client MIME ignored), size/dimension limits, polyglot check, SHA-256, randomized private storage key → `PENDING_REVIEW`. **Nothing is granted.** Admin approval requires ADMIN role, the five-item verification checklist and a verified amount equal to the quoted amount; conditional `PENDING_REVIEW→APPROVED` + unique fulfillment keys make it exactly-once under double clicks and concurrent admins. Duplicate screenshot hash / reused reference are *flags*, never automatic decisions.

## Security

RBAC re-read from the DB on every API call (`server/http.ts`), object-level ownership checks in every service, Zod validation, Mongo-backed rate limits (per IP/user), SSRF-safe fetch with connect-time DNS validation (`server/net/safeFetch.ts`), CSV/XLSX formula-injection guard, HMAC-signed short-lived download URLs, private screenshot streaming to admins only (audited), secrets only via env vars (masked in admin), pino log redaction, security headers in `next.config.mjs`.

## Retention (server/retention.ts, hourly in worker)

Deletes expired evidence, clears expired display-restricted business content (keeps uid + Place ID), expires exports (deletes files), deletes screenshots of settled orders after the configured retention, expires stale orders, purges rate-limit buckets.
