# Implementation status

Legend: **IMPLEMENTED** (code complete, automated tests where noted) · **SANDBOX-TESTED** (verified against mocks / in-memory DB, not live services) · **REQUIRES_CREDENTIALS** · **BLOCKED_BY_RIGHTS** · **NOT_IMPLEMENTED**

Nothing here has been verified against a live vendor API, a live Vodafone Cash wallet, a real S3/R2 bucket, a real Redis, or production MongoDB. No page has been manually exercised in a browser in this build session (see "Verification gaps").

## Results of the checks run in this session

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm run test:unit` | **57 / 57 passed** |
| Integration tests (real in-memory MongoDB replica set, mocked vendors) | `npm run test:integration` | **44 / 44 passed** (≈26 min on this machine) |
| Typecheck | `npm run typecheck:chunked` (whole-project `tsc` OOMs on this machine) | **0 errors** in all 4 chunks; also enforced by `next build` |
| Lint | `eslint` (run per directory on this machine) | **0 errors**, warnings only (mostly pre-existing components) |
| Production build | `next build` | **Passes** (type gate on, 0 type errors) |
| E2E (Playwright) | `npm run test:e2e` | **NOT RUN** — needs a running web + worker + disposable DB; specs written in `tests/e2e/flows.spec.ts` |

Environment note: this dev machine has ~150 MB free on C: and a nearly full D:, which caused out-of-memory crashes for `tsc`, ESLint and `next build` until low-memory settings were used, and makes each DB-backed test take 20–70 s.

### Integration run

Final run: 4 files, **44/44 passed**. Earlier runs surfaced and fixed real defects:

- **Payment approval always failed**: the conditional update filtered on `fulfilledAt: null`, but in Prisma+MongoDB `null` does not match a field that was never set. Same class of bug fixed in the unread-notification count, mark-as-read, screenshot retention (screenshots would never have been deleted), the stale-FX warning and the "no website" results filter. Regression tests added.
- Wallet helpers threw synchronously instead of rejecting.
- Three test expectations corrected (resubmission marks the prior proof SUPERSEDED; cache provider logs its own zero-cost usage row; lesson wording), and the timeout raised from 60 s to 180 s after a slow-disk timeout.

The production build ran successfully before the final null-filter fixes; those files were re-typechecked afterwards (0 errors), but `next build` was not re-run.

## Features

### Foundation / auth
| Feature | Status |
|---|---|
| Credentials + optional Google sign-in (existing NextAuth, hardened) | IMPLEMENTED |
| Roles CLIENT/OPERATOR/ADMIN re-read from DB on every API call | IMPLEMENTED, SANDBOX-TESTED (client-supplied role ignored) |
| Signup validation + rate limit | IMPLEMENTED |
| Email verification for credentials signup | NOT_IMPLEMENTED (Google accounts are verified; trial abuse limited per account + IP rate limits) |
| Account suspension, data export, account deletion (pseudonymization) | IMPLEMENTED |
| Admin promotion CLI (`npm run admin:promote`) | IMPLEMENTED |
| Security fixes to pre-existing routes (unauthenticated S3 upload, public lead CSVs, onboarding IDOR, password hashes sent to browser) | IMPLEMENTED |

### Search & data engine
| Feature | Status |
|---|---|
| Egypt taxonomy (27 governorates; Cairo/Giza/Alexandria districts), AR/EN category synonyms, Arabic normalization, EG phone E.164 | IMPLEMENTED, unit-tested |
| Credit quote, idempotent job creation, atomic max reservation | IMPLEMENTED, SANDBOX-TESTED |
| BullMQ queue + separate worker; Mongo poller fallback; stale-job reaper | IMPLEMENTED; BullMQ path REQUIRES_CREDENTIALS (Redis) — only the Mongo-poll path ran in tests |
| Provider routing (4 modes), immutable per-job snapshot, cache-first, fallback chain, kill switch | IMPLEMENTED, SANDBOX-TESTED |
| Hard spend ceilings (job/daily/monthly/global), circuit breaker, rate limits, retries with jitter, early stop | IMPLEMENTED, SANDBOX-TESTED (job ceiling, retries, fallback, circuit counter) |
| Normalization, qualification, suppression, conservative identity resolution, branch protection, merge review queue | IMPLEMENTED, unit + SANDBOX-TESTED |
| Field-level provenance & retention, display-restricted sources capped at DISPLAY | IMPLEMENTED, tested |
| Settlement: charge only unique qualified delivered records, release unused; partial/failed/cancelled | IMPLEMENTED, SANDBOX-TESTED |
| Trial previews (masked fields) + per-record unlock | IMPLEMENTED, SANDBOX-TESTED |
| Results (server pagination/filters), saved lists, CSV/XLSX export of unlocked + export-permitted fields, formula-injection guard, signed expiring downloads | IMPLEMENTED, SANDBOX-TESTED |
| Website contact enrichment (SSRF-safe, robots-aware) | IMPLEMENTED, **disabled by default**; never run against live sites in tests |
| Premium enrichment / decision-makers / vacancy detection | NOT_IMPLEMENTED (intentionally) |

### Providers
| Adapter | Status |
|---|---|
| Demo fixtures (labeled, non-dialable, example.com) | IMPLEMENTED, tested; default primary on fresh DBs |
| Local licensed DB / permitted cache + owner CSV import with license declaration | IMPLEMENTED |
| Outscraper | REQUIRES_CREDENTIALS + BLOCKED_BY_RIGHTS (unreviewed). Mapping contract-tested on mocked payloads; endpoint shape not machine-verified against live docs |
| Apify (compass/crawler-google-places) | REQUIRES_CREDENTIALS + BLOCKED_BY_RIGHTS. Mapping contract-tested |
| Google Places (official) | REQUIRES_CREDENTIALS; display-only by design (no export/resale) |
| Admin provider console, cost models/FX, caps, simulator, bounded benchmark, invoices, margins, version history + rollback | IMPLEMENTED (UI not browser-tested) |

### Payments & course
| Feature | Status |
|---|---|
| Vodafone Cash manual checkout with per-order snapshot | IMPLEMENTED, SANDBOX-TESTED; **disabled until admin sets the wallet number** |
| Screenshot validation (magic bytes, size, dimensions, polyglot), private storage, admin-only audited viewer | IMPLEMENTED, tested (local driver); S3/R2 REQUIRES_CREDENTIALS |
| Admin review: checklist, verified amount, approve/reject/needs-info, flags, unique verified reference | IMPLEMENTED, SANDBOX-TESTED (incl. concurrent approvals → exactly once) |
| Course enrollment + 50 credits exactly once on approval | IMPLEMENTED, SANDBOX-TESTED |
| Coupons | NOT_IMPLEMENTED (optional in spec) |
| Automatic payment gateway (Paymob etc.) | NOT_IMPLEMENTED by design; `PaymentEvent` model reserved |
| Malware scanning of uploads | NOT_IMPLEMENTED (no scanner available); mitigated by strict image sniffing and never serving uploads publicly |
| Email notifications | IMPLEMENTED best-effort via existing SMTP; REQUIRES_CREDENTIALS (the current `.env` SMTP login is rejected by Gmail — `535 BadCredentials`) |
| Course: syllabus, access control, progress, checklist, admin editor; 1 published sample text lesson | IMPLEMENTED. Other lessons are unpublished placeholders; **no videos, instructor bio, testimonials or case studies were created** — owner must supply real content |

### UI
| Area | Status |
|---|---|
| Public: `/`, `/for-individuals`, `/for-business`, `/course`, `/pricing`, `/contact`, legal drafts, `/login`, `/register` | IMPLEMENTED (not browser-tested) |
| Dashboard (overview, search, jobs, results, lists, credits, billing, course, settings) | IMPLEMENTED (not browser-tested) |
| Admin (overview, payments, providers, costs, jobs, users, packages, course, data, privacy, settings, audit) | IMPLEMENTED (not browser-tested) |
| Brand identity (sign-in palette, logo, CTA styles) applied across public, auth, dashboard and admin | IMPLEMENTED |
| Sign-in / sign-up (email + password, Google when configured), one-step journey onboarding | IMPLEMENTED |
| Landing CRO pass (Dec 2026): shorter landing template, honest pricing-card wording, new `headline`/`ctaCopy` A/B tests, `faq_opened` event — see `docs/LANDING_CRO.md` (owner questions at the end) | IMPLEMENTED |
| Previous lead-request (ticket) service, old landing, B2B questionnaire | REMOVED from the app — archived in `_legacy/` (not built/deployed) |

## Owner actions required

1. **Free disk space** on C: (≈150 MB free) — it destabilizes Node tooling and Windows paging.
2. Run `npx prisma db push` against your Atlas DB (take a snapshot first), then `npm run db:seed`, then `npm run admin:promote -- <your email>`. *This was not done here; your production database was not touched.*
3. Configure Vodafone Cash in `/admin/settings` (number, recipient, instructions) and enable it.
4. Provision Redis and a separate worker host; private S3/R2 bucket (`STORAGE_DRIVER=s3`).
5. Decide the data source: complete `docs/PROVIDER_RIGHTS_CHECKLIST.md` for Outscraper/Apify, or import licensed data. Set verified pricing, FX and spend caps before enabling any paid provider.
6. Fix or replace the SMTP credentials if you want email notifications.
7. Legal review of privacy/terms/acceptable-use (Egypt PDPL 151/2020).
8. Supply real course content (lessons, videos you have hosting rights to, instructor bio) and publish it in `/admin/course`.
9. Delete `_legacy/` once you no longer need the old service (it includes `uploads/` with old customer CSVs). Old `tickets`/`notes`/`payments` collections in MongoDB were not touched — archive or drop them yourself if no longer needed.
10. Run the E2E suite against a staging environment and click through the main flows in a browser before launch.

## Verification gaps / known limitations

- No browser/manual QA of any page; UI correctness rests on types + code review.
- E2E specs not executed.
- BullMQ/Redis, S3/R2, SMTP and all vendor adapters untested against live services.
- Benchmark runs synchronously in the request (bounded to ≤20 records, 25 s); a very slow vendor could hit platform request timeouts.
- Per-provider *concurrency* is not enforced (rate-per-minute is, globally via MongoDB).
- MongoDB TTL indexes are not declared (Prisma can't); retention is enforced by the worker's hourly sweep instead.
- Suppression entries can be added but not removed from the UI (deliberately conservative).
- `/admin` operators: most admin APIs are ADMIN-only; OPERATOR is a reserved support role with limited access.
- Unit-economics numbers in docs are hypothetical; package prices are untested hypotheses.
