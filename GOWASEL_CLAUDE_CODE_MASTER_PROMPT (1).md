# GOWASEL — CLAUDE CODE MASTER BUILD PROMPT

You are the principal engineer, product architect, security engineer, and QA lead for Gowasel. Build a production-minded, working Egypt-first Business Discovery SaaS in the EXISTING repository. Do not merely create a mockup, TODO list, or static dashboard. Work autonomously in phases, inspect the repository first, implement, run tests, fix issues, and report actual results. Never claim an integration works without credentials and a successful test. Ask the owner only for genuinely blocking secrets/business decisions; otherwise use documented defaults and clearly marked placeholders.

## 0. Mission and product boundaries

Gowasel is a Business Discovery and Opportunity Research platform, not a generic Google Maps scraper and not a bulk spam platform. Two journeys share one data engine:
1. Individuals (students, graduates, freelancers, skill owners) discover suitable organizations to research and professionally approach for potential jobs, internships, projects, and clients. Never claim a company has an open vacancy without evidence. Discovery is not employment verification.
2. B2B users (agencies, sales teams, suppliers) discover and qualify potential business customers.

A separate 199 EGP educational course teaches Skill → Positioning → Find → Research → Approach → Conversation → Offer → Follow-up → Opportunity. The course is valuable independently of Gowasel, but includes a configurable grant of 50 trial credits when purchased and linked to an account. Do not force continued SaaS purchases to complete the course. Course material, examples, testimonials, results, discounts, guarantees, and scarcity must never be fabricated. If course videos or evidence do not exist, implement clearly labeled admin-managed placeholders, not fake content.

Primary language: natural Egyptian Arabic, RTL. English technical terms may be used naturally. Excellent mobile UX, accessibility, responsive design, clear honest copy. The business-facing journey should not assume users are students; the individual journey should not imply B2B sales is the same as job hunting.

## 1. Non-negotiable discovery and execution workflow

1. Inspect repository structure, package manager, Next.js version, existing Prisma schema, auth, styling, deployment, routes, payment integrations, existing manual payment flows, and existing Gowasel functionality. Preserve working features, existing design tokens and data. Make a brief implementation plan and dependency graph. Do not overwrite or delete existing code/data without need. Use migrations/backups for data changes.
2. Read any provided Gowasel blueprint as strategic context, but scope this deliverable to an operational MVP. A 12-layer event graph, nine providers, AI scoring, LinkedIn people scraping, automated outreach and complex intelligence are NOT MVP acceptance criteria.
3. Implement vertical slices in this order: foundation/auth → search and data model → queue and provider adapter → normalization/dedupe → results/export → wallet/credits → payment/course entitlements → admin/observability → tests/deployment.
4. After each slice, run lint/typecheck/tests and repair failures. Do not stop at scaffolded components. At end produce a file-by-file changelog, commands run, test results, env requirements, known limitations, and deployment guide.
5. Do not silently substitute fake production data. Demo mode must be visibly marked and isolated from production billing.

## 2. Preferred stack

- Next.js App Router, TypeScript strict mode, React, Tailwind CSS, shadcn/ui where already installed.
- Prisma + MongoDB Atlas. Respect Prisma MongoDB requirements, including replica set for transactions; use `prisma db push` rather than pretending relational migrations apply. Maintain safe schema evolution/backups.
- Existing auth provider if sound; otherwise Auth.js/NextAuth with secure sessions, role-based access (USER, ADMIN), email verification as appropriate, rate limits, and secure password hashing if credentials auth is offered.
- Redis + BullMQ for durable background queues, job retry/backoff and separate long-running Node worker process. Do NOT run scraping/enrichment as a long Next.js request or rely on serverless background execution.
- Zod for validation, libphonenumber-js for Egypt phone normalization, XLSX/CSV generation with formula-injection protection, S3-compatible object storage if necessary, structured logging and error tracking.
- Deploy web and worker separately. Docker Compose for local MongoDB replica set/Redis/web/worker if feasible, plus `.env.example` and setup docs. Do not assume Vercel hosts persistent workers.
- Keep source adapters in their own modules, behind an interface. Start with ONE compliant/contractually permitted provider and optional second fallback. Research provider terms and commercial storage/export rights before enabling persistent resale; never treat a third-party scraper's availability as a license. Official Google Places content has usage/caching/storage restrictions; a Google Place ID may be stored as allowed but that does not authorize indefinitely storing/reselling all Google-derived fields. Track field-level provenance and retention policy. If rights cannot be established, ship a functional demo using licensed/owner-supplied/open permitted fixtures and disable the problematic production connector with a clear admin warning.
- Never implement CAPTCHA bypass, proxy rotation to evade restrictions, unauthorized login scraping, private contact harvesting, or bulk unsolicited WhatsApp automation. Only permitted public business information, appropriate use and suppression/opt-out workflows. Add deletion/retention controls for personal information.

## 3. Core UX / information architecture

Public pages:
- `/` Gowasel business-facing product landing page: Egypt-first discovery, qualified business lists, data freshness and transparent limitations; real screenshots only.
- `/for-individuals` opportunity discovery: skill, target organizations, professional research, not guaranteed vacancies.
- `/for-business` B2B prospecting: target by category/geography and completeness.
- `/course` standalone course landing page in conversational Egyptian Arabic: clear outcomes, syllabus, exercises, actual instructor bio/evidence only, honest no-job-guarantee FAQ, 199 EGP configurable price, course access and included 50 credits when configured.
- `/pricing`, `/login`, `/register`, `/privacy`, `/terms`, `/acceptable-use`, `/contact`.

Authenticated app:
- `/dashboard`: balance, recent searches, saved lists, exports, quick-start journey selection.
- `/dashboard/search`: intent (individual/business), category/keywords (AR/EN), governorate/city/district, desired result count, optional completeness requirements; show credit estimate before confirming; search previews must be clear about whether fields are hidden.
- `/dashboard/jobs/[id]`: status (queued/running/partial/completed/failed/cancelled), progress, error state, fulfilled count, charged credits and refund/release, retry where safe.
- `/dashboard/results/[id]`: paginated, filterable, accessible table with name, category, area, business phone where permitted, website, publicly listed business contact, source/provenance/freshness, completeness and status. No unsupported 'verified' badge. Distinguish missing, unverified, recently checked. Save list, export purchased/unlocked records only.
- `/dashboard/lists`, `/dashboard/credits`, `/dashboard/billing`, `/dashboard/course`, `/dashboard/settings`.
- `/admin`: role-protected metrics, jobs, providers, failed tasks, source/rights configuration, pricing/credit grants, payment reconciliation, course catalog/lessons, user support and audit logs.

Design: premium but simple, Arabic-first RTL, sensible typography, mobile-first, loading/empty/error states, skeletons, keyboard navigation, sufficient contrast, reduced motion. No invented logos, testimonials, usage counts, screenshots, results, success rates, or timers.

## 4. Data model — implement Prisma MongoDB schema with indexes and appropriate references

Minimum entities (adapt naming to existing schema):
- User: id, email unique, name, auth fields/roles, createdAt, updatedAt, account status.
- Wallet: userId unique, availableCredits, reservedCredits; use integer amounts.
- CreditTransaction: immutable ledger, userId, amount signed, type (PURCHASE/COURSE_GRANT/TRIAL_GRANT/RESERVE/CAPTURE/RELEASE/REFUND/ADMIN_ADJUSTMENT), idempotencyKey unique, referenceId, metadata, timestamp. Ensure wallet totals and ledger reconcile; use atomic operations/transactions.
- SearchJob: userId, intent, normalized filters, requestedCount, estimatedCost, reservedCredits, actualCharged, fulfilledCount, status, idempotencyKey, errorCode, timestamps, provider metrics. Status transitions validated.
- SearchResult / JobBusiness: searchJobId, businessId, visibility/unlock status, delivery timestamp, unique pair.
- Business: internal stable UUID (never derive identity solely from phone/name), canonical display fields only where permitted, category taxonomy, geo, website, public business contacts, coverage score, freshness, timestamps, source-rights flags.
- BusinessIdentifier: businessId, source, externalId/placeId/domain/phone identifiers, provenance and confidence. A phone/domain may be shared across branches; never auto-merge solely on one shared value.
- BusinessEvidence: field, value or pointer, source, capturedAt, lastCheckedAt, confidence, permittedUses, expiresAt/retention, rights/license notes; do not keep raw third-party content forever by default. Enforce retention.
- SourceProvider: name, enabled, permitted uses, cost model, rate limits, health, rights review date, adapter key, priority, supported intents/categories/regions, currency, configurable estimated cost per request/record, measured cost, timeout, daily/monthly spend caps, fallback eligibility, last health check, config version. Never store API keys as plaintext in database; use encrypted secrets or environment-backed secret references.
- ProviderRoutingPolicy and ProviderCostEvent: admin-configurable provider selection strategy, allowed fallback chain, job cost estimates vs actual charges, currency/FX assumptions, qualified unique yield, duplicates, errors, cache hits, timestamps. Keep immutable historical cost events and provider configuration snapshots for each job.
- ManualPaymentSubmission: orderId, userId, paymentMethod (VODAFONE_CASH), expectedAmountMinor, destinationNumberSnapshot (masked for user display as appropriate), senderNumber (optional, minimized), customerReference (optional), screenshotStorageKey, submittedAt, status (PENDING_REVIEW/APPROVED/REJECTED/NEEDS_INFO), reviewedBy, reviewedAt, adminNotes, rejectionReason, fulfillmentIdempotencyKey. Payment proof is evidence for review, NOT automatic confirmation.
- SavedList and SavedListItem with ownership checks.
- ExportJob: owner, format, storage key, expiry, status, included result IDs.
- PaymentOrder: userId, provider, amountMinor, currency EGP, kind (CREDITS/COURSE), status, providerReference, idempotency key, timestamps.
- PaymentEvent: unique provider event id, payload digest, processedAt, result for webhook dedupe/audit; sensitive payloads redacted.
- CreditPackage: admin-configurable EGP price, credits, enabled, description. Initial experimental plans: 149 EGP/100; 399 EGP/400; 899 EGP/1000; 1990 EGP/3000. These are configurable hypotheses, not established profitability.
- Course, Module, Lesson, CourseEnrollment, LessonProgress, Coupon (optional), EntitlementGrant. Initial course price 199 EGP; 50 included credits exactly once per paid enrollment using idempotency key. Never grant on mere client redirect.
- AuditLog, SuppressionEntry / opt-out, AdminConfig.

Index ownership/userId, job status and creation, normalized geo/category, unique provider identifiers where appropriate, event/idempotency keys, expiration/TTL for temporary exports and evidence as legally required. Implement safe pagination and bounds.

## 5. Provider abstraction and discovery engine

Define `DiscoveryProvider` interface with capability declaration (supported geography, categories, fields, commercial permitted uses, per-request cost estimate), `search(query, context)`, `getDetails` where allowed, health, and normalized output. Keep vendor SDK/credentials only server-side. Implement one provider integration using official documented API if owner supplies credentials and rights are compatible; optional fallback provider. If unavailable, include realistic clearly labeled seeded/demo fixtures and a provider contract test, not false live search.

Request flow:
1. Validate and canonicalize query (Egypt governorate/district taxonomy, Arabic variants, synonyms and English equivalents); enforce count and credit caps.
2. Check own reusable records only if provenance/license permits reuse and freshness window is satisfied. Avoid reselling restricted third-party content.
3. Estimate remaining coverage and provider cost; reserve maximum credits atomically with idempotent job creation. Never charge for raw duplicate/unusable rows.
4. Queue discovery in BullMQ. Worker splits search by geo/category cells only within provider terms and budget, fetches bounded batches, normalizes, dedupes, assesses suitability and field completeness, and persists permitted fields with provenance.
5. Normalize Egyptian phone to E.164, domains, URLs, Arabic alef/hamza/ya variants, categories and locations; retain original display name when permitted. Identity resolution: exact external identifier when reliable; multi-signal candidate matching (name/category/location/domain/phone) with conservative threshold; ambiguous merges go to admin review. Distinct franchise branches must remain distinct.
6. Enrichment: only permitted official business websites/directories/APIs, robots/terms-aware and rate-limited; extract business contact channels, never assert a hiring vacancy or decision-maker identity without evidence. Record per-field source, timestamp, permission and confidence.
7. Deliver unique qualified records, calculate actual charge from fulfilled/unlocked records, capture actual credits, release unused reservation. On failure/cancellation, release unused credits. Support partial results transparently.
8. Exports only contain paid/unlocked data and respect source rights; CSV formula injection guard; expiring signed download URLs and authorization checks.
9. Implement timeouts, retries with jitter, circuit breakers, provider budget ceilings, cancellation, dead-letter handling, source health and structured progress events. Prevent duplicate concurrent jobs from double charging.

Pricing definition: one base credit per UNIQUE DELIVERED QUALIFIED BUSINESS RECORD (subject to owner-configurable field requirements). Premium enrichment is a separately quoted/charged feature only when actually implemented. Do not imply every record has email, website, or decision-maker. Free trial: configurable 10 previews, abuse controls, no fake unlimited trials. If trial previews include provider-restricted fields, obey provider display requirements.

### 5A. Admin-controlled scraping/discovery engines, routing and cost optimization — REQUIRED

The owner must be able to switch discovery engines/providers and tune costs **from /admin/providers and /admin/provider-costs WITHOUT editing source code or redeploying**, provided the adapter was already implemented and its credentials/rights are valid. Provider changes affect NEW jobs only; running jobs use an immutable snapshot of the selected adapter, policy, price assumptions and maximum spend. Never pretend an arbitrary unimplemented provider can be added by typing its name: expose only installed/tested adapters and a documented adapter-development contract.

Build real adapters behind the DiscoveryProvider interface: (a) Licensed/owner-supplied or permitted local database/cache provider, (b) at least one live external provider integration selected after rights/credential confirmation, e.g. Outscraper or a compatible Apify Actor, (c) optional second external adapter/fallback if credentials and commercial terms permit, and (d) clearly labeled demo fixture provider for development. Official Google Places API is an OPTIONAL distinct adapter with strict usage/caching/storage/export restrictions, NOT a source for unrestricted resale. Do not implement prohibited circumvention or assume third-party scraping API grants redistribution rights. For an Apify Actor, its specific billing model, fields and permitted uses must be configured/verified; for Outscraper, its actual endpoint and billing rules must be verified against current docs. Do not hardcode speculative live prices.

Admin provider console requirements:
- View each installed engine's status, rights/permission status, credentials readiness (masked), health, latency, recent failures, coverage by Egypt category/region, fields supported, latest observed cost, currency, configured estimate, cost per 1000 raw results, cost per 1000 UNIQUE QUALIFIED deliverable businesses, duplicate/unusable percentage, cache-hit rate and actual spend by day/month.
- Enable/disable providers, set priority order, choose routing mode (MANUAL_PRIMARY, CHEAPEST_ELIGIBLE, QUALITY_FIRST, AUTO_BALANCED), primary and ordered fallback engines, provider-specific max records/request, concurrency/rate limits, daily/monthly EGP-equivalent spending ceiling, max spend/job, timeout, retry count, freshness thresholds and minimum quality/required fields. Require explicit confirmation for high-risk changes; preserve change history and rollback.
- Support configurable vendor cost formula: per run, per query, per raw record, per detail/enrichment call, fixed minimum, or combination, with currency and manually configurable FX assumption timestamp; capture actual vendor-billed usage where available and distinguish estimates from invoices. Never let admin-configured COST estimates alter actual vendor invoices or pretend prices changed upstream.
- Provide a read-only provider comparison simulator for a sample Egypt query (restaurants, software companies, real estate, factories, Cairo/Giza/Alexandria), showing estimated cost, expected qualified unique yield, completeness, rights suitability and projected customer gross margin. Label projections as estimates. Optionally run small bounded live benchmark jobs only after admin confirms maximum budget.
- Provide one-click provider switch for new jobs, and a safe fallback policy: cache/permitted reusable DB first → chosen eligible provider → fallback only when permitted, needed and within budget. Skip providers with invalid rights/credentials or open circuit breaker. On budget exhaustion, pause and show honest partial results rather than incur uncontrolled spend. Customer-facing credits pricing must be decoupled from vendor costs and admin-configurable; never silently charge extra credits after quote/reservation.
- Admin can set target gross margin and a per-qualified-record internal cost threshold. Show warning if a package's observed contribution margin drops below threshold, or if vendor pricing/FX changes. Display full cost waterfall: raw discovery + details + enrichment + retries + infrastructure estimate + payment/admin costs, as applicable. Cost and margin metrics are internal only, not exposed to customers.
- Prevent abusive searches: cache reuse where licensed, normalized query coalescing, per-user quotas, dedupe before paid enrichment, early stopping when requested qualified count reached, category/geo partitioning only where provider permits, bounded results, rate limits, cost reservation and kill switch. Avoid spending money re-fetching fresh permitted records; preserve field-level provenance and expiration.

Unit-economics examples MUST be presented as hypothetical, not live quotes. Define `effectiveCostPerQualifiedBusiness = (discovery + detail + enrichment + retry costs) / numberOfUniqueQualifiedDeliveredBusinesses` (if denominator zero, show N/A and record the loss). Show gross margin per package from observed costs and FX. Do not promise scraping is always cheap: vendor prices, Egypt coverage, duplicate rates, provider rights and data completeness are variable. Include a provider benchmark tool and docs explaining how owner can choose the cheapest *acceptable* engine from the dashboard.

## 6. Vodafone Cash manual payments, admin approval, entitlements and course

**The launch payment method is MANUAL VODAFONE CASH, NOT an automatic payment gateway.** Do not integrate Paymob or assume a webhook for launch. Architect an optional future PaymentGateway adapter, but the working MVP checkout must be Vodafone Cash transfer + screenshot upload + explicit admin verification. No automatic payment approval from OCR, screenshot appearance, claimed transaction ID, or customer redirect.

Admin-configurable payment settings (server-side, audited): enable/disable Vodafone Cash, destination wallet number, displayed recipient name, transfer instructions in Egyptian Arabic, screenshot size/type policy, order expiry, contact/support text. Do not hardcode the owner's real number in source or .env.example. The checkout reads the CURRENT active settings, and each created order snapshots the destination number, recipient, package/course, exact EGP amount and credited quantity so later admin changes cannot mutate an existing order.

Customer payment journey:
1. User selects a credit package or 199 EGP course (both prices configurable). Server creates a unique order with immutable quoted EGP amount and order reference, status AWAITING_TRANSFER. Show Vodafone Cash number with copy action, recipient name, exact amount, reference and clear transfer instructions. Explicitly say activation happens only after manual review.
2. User transfers money outside the app using Vodafone Cash. They return to the order, upload a payment screenshot (required), optionally provide sender number/transaction reference, and submit. Accept safe image formats (JPEG/PNG/WebP), enforce MIME/content validation, maximum bytes and dimensions, private object storage, randomized keys, access-controlled short-lived signed URLs; no public screenshot URLs or sensitive screenshots in logs. Virus/malware scanning if available. Never trust a user-supplied URL/path or price.
3. Transition to PENDING_REVIEW, show a clear Arabic confirmation, order ID and status on /dashboard/billing. Allow safe resubmission after NEEDS_INFO/REJECTED with versioned proof and audit trail; rate-limit submissions. Never allow customer to mark payment approved or edit quoted amount.
4. /admin/payments is a secure review queue with pending counts, filters, order details, expected amount, destination snapshot, user, submission time, optional sender/reference and an authenticated screenshot viewer. Admin MUST verify the actual incoming transfer independently in their Vodafone Cash transaction history/SMS/app or other authoritative wallet evidence; screenshot alone is forgeable. Display an explicit verification checklist and confirmation dialog. Admin may APPROVE, REJECT with reason, or REQUEST_MORE_INFO. Capture admin ID, time, note, verified external reference if available, and immutable audit event. Flag potential duplicate transaction references, repeated screenshots/hashes, mismatched amounts, destination or sender for investigation; do not automatically approve or reject solely on heuristics.
5. ONLY upon server-authorized ADMIN APPROVAL, fulfill order EXACTLY ONCE in a database transaction: CREDITS adds the purchased package amount via immutable credit ledger; COURSE grants enrollment and its configured included credits (default 50) once. Use unique fulfillment/idempotency keys and conditional order status transition to prevent double-credit from retries, double clicks or concurrent admins. An already approved order cannot be fulfilled again. Rejected/awaiting/pending orders grant NOTHING. Admin can issue a documented adjustment/reversal separately with reason and audit trail; never silently delete ledger entries.
6. Show user-facing statuses: Waiting for transfer, Under review, More information needed, Approved/activated, Rejected, Expired. Notify via in-app notification; optional email if configured. Admin must be able to configure or disable checkout and manage support disputes. Explicitly document manual processing and do not promise instant approval.
7. Admin payment settings, screenshots, review decisions and credit grants must be RBAC protected; audit all changes. Screenshots have a configurable retention/deletion policy and minimal personal-data collection. Never display sender phone/screenshot to unrelated users. Admin may enter a verified wallet transaction reference; enforce uniqueness when present, with manual conflict review. Provide test fixtures for forged/reused screenshot, double approval, concurrent review, rejected payment, partial transfer, mismatched amount and proof resubmission.

Course platform: admin-managed modules/lessons, text/video URLs where rights/hosting are available, access control, progress tracking, downloadable templates when supplied, exercise/checklist, real case studies or labeled examples. Syllabus must distinguish employment outreach from freelance/business outreach. Core content includes positioning, discovery, research, professional contact, personalization, response handling, offer, follow-up, tracking, and privacy/anti-spam. Do not generate fake video assets. Provide a working sample text lesson and mark unsupplied lessons as unpublished.

## 7. Security, privacy and reliability

Server-side RBAC and object-level authorization on every endpoint. Zod request validation, CSRF/session protection as appropriate, secure cookie settings, webhook signatures, no secrets in client bundles/logs, rate limits per user/IP, credit transaction idempotency, query cost and export abuse limits, data minimization, account deletion/data export, suppression/opt-out workflow, safe URL fetching against SSRF (block private IPs, localhost, cloud metadata, redirect revalidation), XSS-safe rendering, CSV injection guard, no automated mass outreach. Log provider and payment failures without personal data leakage. Provide terms and privacy templates clearly marked for legal review in Egypt and provider rights assessment. Retention/erasure policies must override any blanket 'keep raw evidence forever' aspiration.

## 8. API surface (adapt to existing routing conventions)

- `GET /api/me`, `GET /api/wallet`, `GET /api/wallet/transactions`
- `POST /api/search/estimate`, `POST /api/search/jobs` (idempotency key), `GET /api/search/jobs`, `GET /api/search/jobs/:id`, `POST /api/search/jobs/:id/cancel`
- `GET /api/search/jobs/:id/results` (server-side pagination/filtering), `POST /api/search/jobs/:id/export`, `GET /api/exports/:id`
- `GET/POST /api/lists`, `GET/PATCH/DELETE /api/lists/:id`, `POST/DELETE /api/lists/:id/items`
- `GET /api/packages`, `POST /api/checkout` (server-derived amount), `POST /api/payments/:orderId/proof` (private screenshot upload), `GET /api/payments/:orderId`
- `GET /api/course`, `GET /api/course/lessons/:id` (entitlement checked), `POST /api/course/lessons/:id/progress`
- Admin endpoints for provider routing/cost models/budgets/benchmarking and health, jobs, catalog, packages, Vodafone Cash settings, manual payment review/approve/reject/request-info, reconciliation, refunds/grants and audits. Never trust client-provided role, price, balance or fulfillment status.

Define typed request/response schemas, error codes and loading/retry semantics. Use polling initially for job progress; SSE only if architecture supports it reliably.

## 9. Testing and acceptance criteria

Unit tests: Egyptian Arabic normalization, phone/domain cleanup, category mapping, duplicate/branch behavior, pricing/credits, allowed job state transitions, rights/retention checks, export escaping.
Integration tests: search creation/reservation, worker success/partial/failure/cancel, retries and idempotency, concurrent wallet operations, manual payment screenshot validation/private storage, independent admin approval, double/concurrent approval prevention, rejected/expired/needs-info states, exact-once course enrollment/50-credit grant, unauthorized access and export ownership. Mock vendor responses in CI; do not depend on live paid APIs.
E2E tests (Playwright): Arabic RTL mobile and desktop onboarding; trial preview; funded search; job status and results; CSV export; Vodafone Cash checkout, screenshot upload, pending-review status, admin approval then enrollment/credits; admin role protection; provider switching and cost/budget controls. Include accessibility checks where practical.

Acceptance gates:
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` pass (or equivalent existing package manager scripts).
- New user can register, view trial, search via configured permitted provider OR visibly labeled demo, view results, save/export authorized results.
- Credits never become accidentally negative; reservation/capture/release are idempotent under retries and webhook replay.
- Only an independently verified and explicitly ADMIN-APPROVED Vodafone Cash course order grants enrollment and configured included credits (default 50) exactly once; screenshot submission alone NEVER grants entitlement. Credit package orders follow the same rule.
- Admin can change active installed discovery engine, fallback, provider cost assumptions and budgets from the dashboard; changes apply to new jobs, are audited, and never exceed hard spending ceilings.
- Two users cannot read each other's jobs, lists, exports or lessons.
- All production claims, prices, policies, sources and integrations match actual implementation.
- App boots locally with documented setup; separate worker starts; deployment instructions include MongoDB replica set, Redis, secrets, webhooks, worker process and health checks.

## 10. Deliverables and final report

Provide complete implemented code IN REPOSITORY, not giant snippets in chat. Include:
- Updated source files, Prisma schema, indexes, seed/demo script, `.env.example`, README, architecture and data-flow docs, provider-rights checklist, Vodafone Cash manual payment/admin verification guide, provider-cost optimization and switching guide, test suite, Docker/local development setup, admin setup and deployment runbook.
- `.env.example` must list DATABASE_URL, AUTH_SECRET and provider-specific auth vars, REDIS_URL, SOURCE_PROVIDER, SOURCE_API_KEY, VODAFONE_CASH configuration (set securely via admin, no real wallet number committed), optional future PAYMENT_PROVIDER credentials, STORAGE vars, APP_URL, etc. Never commit real secrets.
- An honest `IMPLEMENTATION_STATUS.md` with each feature: IMPLEMENTED / SANDBOX-TESTED / REQUIRES_CREDENTIALS / BLOCKED_BY_RIGHTS / NOT_IMPLEMENTED. Report exact commands and outcomes, remaining owner actions and cost/rights risks.
- A staged rollout recommendation: 10–20 beta users; sample queries across Cairo/Giza/Alexandria and categories (restaurants, software companies, real estate, factories); compare provider unique qualified records, missing fields, latency, per-qualified-record cost, rights and complaints; adjust credit prices only from measured unit economics.

Start by inspecting the repo and reporting the actual stack and implementation plan. Then execute the work. Do not ask me to approve every step. Do not fabricate completion or live API/payment verification. If a required external integration cannot be completed without credentials or licensing, implement its interface, sandbox tests, admin warnings and setup instructions, and continue with all independent work.
