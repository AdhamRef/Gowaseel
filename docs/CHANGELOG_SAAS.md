# Changelog — Gowasel SaaS build

Everything below is new unless marked *changed*. The existing manual lead-request (ticket) service is preserved.

## Data model
- *changed* `prisma/schema.prisma` — existing models kept; `User` gains optional `accountStatus/primaryIntent/deletedAt/lastLoginAt` + `wallet`; `AuditLog.byUserId` now optional (system actions) + `actorRole/ipHash` + indexes. New: Wallet, CreditTransaction, SearchJob, SearchJobEvent, SearchResult, Business, BusinessExternalId, BusinessIdentifier, BusinessEvidence, BusinessMergeCandidate, SourceProvider, ProviderConfigVersion, ProviderRoutingPolicy, RoutingPolicyVersion, ProviderCostEvent, CreditPackage, PaymentOrder, ManualPaymentSubmission, VerifiedTransferReference, PaymentEvent, EntitlementGrant, Course, CourseModule, Lesson, CourseEnrollment, LessonProgress, SavedList, SavedListItem, ExportJob, SuppressionEntry, AdminConfig, AdminConfigVersion, Notification, RateLimitBucket, ContactMessage.
- `backups/schema.prisma.pre-saas.bak`, `backups/package.json.bak` — pre-change copies (git-ignored).
- `prisma/seed.ts`, `server/seed/catalog.ts` — create-only seed: 5 providers, routing policy, 4 hypothetical packages, course with 8 modules (1 published sample text lesson, the rest unpublished placeholders).

## Server (`server/`)
- `env.ts`, `logger.ts` (pino + PII/secret redaction), `errors.ts`, `db.ts` (transaction retry), `http.ts` (DB-backed RBAC, Zod, error mapping, per-IP rate limit), `audit.ts`, `notify.ts`, `ratelimit.ts` (Mongo fixed window), `storage.ts` (S3/R2 or local + HMAC-signed URLs), `queue.ts` (BullMQ), `retention.ts`, `suppression.ts`, `lists.ts`, `account.ts` (data export / deletion).
- `normalize/` arabic, phone (libphonenumber, EG), url/domain/email. `taxonomy/` 27 governorates + Cairo/Giza/Alexandria cities & districts; 22 categories with AR/EN synonyms.
- `config/` versioned admin config (search/credit rules, Vodafone Cash) with defaults.
- `credits/wallet.ts` — ledger + reserve/capture/release/unlock/adjust, reconciliation.
- `search/` query canonicalization + hash, state machine, service (estimate/create/cancel/retry/finalize), results presenter + unlock.
- `providers/` interface, registry, cost math, routing/eligibility/snapshot, budget ceilings, circuit breaker, admin console service (config changes w/ high-risk confirmation + versions + rollback, simulator, benchmark, invoices, cost/margin summary). Adapters: `local_cache`, `demo`, `outscraper`, `apify`, `google_places`.
- `discovery/` normalize, qualify, identity resolution, persist with field evidence, processJob (worker pipeline), SSRF-safe enrichment (off by default), licensed CSV import + merge decisions. `net/safeFetch.ts`.
- `exports/` formula-injection guard, CSV/XLSX builder with per-field export rights.
- `payments/` image validation, orders/checkout/proof, admin review (exactly-once fulfillment).
- `course/service.ts` — syllabus, entitlement-checked lessons, progress, admin grants.

## Worker
- `worker/index.ts` — BullMQ consumer + Mongo poller + stale-job reaper + hourly retention + `/healthz`.

## API (`app/api/`)
User: `me`, `wallet`, `wallet/transactions`, `search/estimate`, `search/jobs` (+ `[id]`, `cancel`, `retry`, `results`, `export`), `results/[id]/unlock`, `exports` (+ `[id]`), `files`, `lists` (+ `[id]`, `items`, `export`), `packages`, `checkout`, `payments` (+ `[orderId]`, `proof`, `cancel`), `course` (+ `lessons/[id]`, `progress`), `notifications` (+ `read`), `account/export`, `account/delete`, `contact`, `health`.
Admin: `overview`, `providers` (+ `[key]`, `health`, `rollback`, `simulate`, `benchmark`), `routing-policy`, `provider-costs`, `jobs` (+ `[id]`), `payments` (+ `[orderId]`, `screenshot/[subId]`), `settings`, `packages`, `users` (+ `[id]`), `course`, `audit`, `suppressions`, `contact`, `data`.

## Security fixes to existing code (*changed*)
- `app/api/upload/route.js` — was **unauthenticated** with a client-chosen S3 key (anyone could overwrite bucket objects); now staff-only with server-generated keys and a size cap.
- `app/uploads/[filename]/route.ts` — delivered lead CSVs were downloadable **without auth**; now requires sign-in + ticket ownership or staff role; strict filename pattern.
- `app/api/onboarding/[userId]/route.ts` — GET/POST had **no auth** (IDOR: read/overwrite any profile); now session user must match.
- `app/api/auth/signup/route.ts` — Zod validation, email normalization, min password length, per-IP rate limit, wallet creation, audit.
- `lib/auth.ts` — typed `NextAuthOptions`; Google only when configured; suspended/deleted accounts blocked; open-redirect-safe `redirect`; invalid `signUp` page key removed.
- `lib/auth-utils.ts` — no longer logs user records; never selects `passwordHash`; blocks suspended accounts.
- Ticket pages (`app/admin/tickets/[id]`, `app/dashboard/tickets/[id]`, `app/dashboard/requests`) — `omit: { passwordHash: true }` (password hashes were being serialized to the browser).
- `app/api/tickets/[id]/upload/route.ts` — read `params.ticketId` from an `[id]` folder (always undefined); fixed.
- Legacy route handlers converted to Next 15 async `params`; Buffer responses typed.
- `middleware.ts` — `/admin` now behind the auth middleware.
- `next.config.mjs` — type errors now fail the build; security headers; `poweredByHeader` off.

## UI
- Shared: `components/app/` (app shell, UI states, safe Markdown), `lib/client/` (API client, formatters).
- Public: new `/` (business-facing), `/for-individuals`, `/for-business`, `/course` (+ `lessons/[id]` preview), *changed* `/pricing`, `/login`, `/register`, `/privacy`, `/terms`, `/acceptable-use` (legal drafts), `/contact` (incl. opt-out). `components/public/`.
- `/leads-service` — the previous landing page, preserved (import paths aliased; type annotations added).
- Dashboard: layout + overview, search, jobs (+ detail), results, lists (+ detail), credits, billing (+ order), course (+ lesson), settings, `requests` (previous ticket list). `components/dashboard-app/`.
- Admin: layout + overview, payments (+ review), settings, packages, users (+ detail), privacy, audit, providers, provider-costs, jobs (+ detail), course editor, data, `tickets` (previous ticket console). `components/admin-app/`, `components/admin-console/`.
- *changed* `app/layout.tsx` — honest metadata, toast provider.
- *removed* `app/dashboard/_components/DashboardClient.tsx` — unused component full of hardcoded mock tickets/revenue.
- *changed (type fixes only)* `components/admin/admin-ticket-details.tsx`, `components/dashboard/ticket-details.tsx`, `components/onboarding/onboarding-form.tsx`, `app/onboarding/page.tsx`, `components/landing/{partners/partners,pricing/pricingList,testimonials,FAQ,trustproof}.tsx`, `components/ui/3d-marquee.tsx`.

## Tooling
- *changed* `package.json` — removed unused v0 scaffold deps (`svelte`, `vue`, `@remix-run/react`, `fs`, `path`, …) that broke installs; pinned `"latest"` ranges; added bullmq, ioredis, libphonenumber-js, pino, exceljs, image-size, S3 presigner; dev: vitest, mongodb-memory-server, tsx, playwright, eslint 9. Scripts: lint, typecheck(+chunked), test(:unit/:integration/:e2e), worker, db:push/seed, admin:promote.
- `.npmrc` (`legacy-peer-deps`), `eslint.config.mjs`, `vitest.config.ts`, `vitest.integration.config.ts`, `playwright.config.ts`, `config/typecheck/*.json`, `Dockerfile` (web/worker targets), `docker-compose.yml`, `.dockerignore`, `.env.example`, *changed* `.gitignore`.
- Tests: `tests/unit/*` (normalization, phone/domain, categories/geo, identity/branches, qualification, state machine, pricing/cost/margins, export escaping, rights, SSRF, image validation, CSV import, adapter contracts), `tests/integration/*` (credits concurrency/idempotency, search lifecycle incl. partial/failure/cancel/retry/budget/fallback/suppression/demo/trial, payments exactly-once, exports/lists/course ownership, route RBAC), `tests/e2e/flows.spec.ts`.
- Docs: `README.md`, `IMPLEMENTATION_STATUS.md`, `docs/*`.

## Unification & rebrand (follow-up)

- **One product.** The previous manual lead-request (ticket) service — its pages, APIs, components, onboarding questionnaire, old landing (`/leads-service`), `lib/models`, old assets and `uploads/` — moved to `_legacy/` (reversible; excluded from build, typecheck, lint and Docker). `Ticket`, `Note`, `Payment` models and the old onboarding fields removed from `prisma/schema.prisma` (MongoDB collections themselves untouched). `pnpm-lock.yaml` archived; 11 packages only the old code used were uninstalled.
- **Brand identity** from the sign-in/sign-up pages applied everywhere: palette tokens + Tailwind colors (`brand-navy/plum/magenta/coral`) in `app/globals.css`, `.brand-canvas`/`.brand-cta`/`.brand-text`/`.brand-chip`, shadcn `Button` default = magenta→coral CTA, `components/brand/logo.tsx` using `public/GWLogo.png` (header, footer, app shell, favicon, emails). All new pages migrated from the interim purple palette.
- **Auth rebuilt** in the same design (`components/auth/*`): working email/password sign-in (it was commented out), Google only when configured, journey choice at sign-up (completes onboarding), safe callback URLs, no fabricated testimonial/claims. New one-step `/onboarding` (journey choice) for Google and older accounts, `POST /api/account/onboarding`. Middleware cleaned.
- `lib/email.tsx`: old ticket templates replaced by a branded, escaped `brandedEmail()` layout used by notifications.

## UI/UX redesign (2026 SaaS look)

- **Design kit** `components/kit` (Page, PageHeader, Panel, KpiStrip, PromoCard, ActivityFeed, DataTable, StatusPill, Callout, Steps, …), `BarChart` and `SegmentedTabs` (client). Documented in `docs/DESIGN_SYSTEM.md`. shadcn primitives restyled (rounded cards/inputs/dialogs, brand CTA default).
- **New app shell** for user and admin: light sidebar with active pill and badges, sticky top bar with ⌘K command search, notifications and account menu, wallet widget, mobile drawer.
- **Dashboard and admin home** rebuilt: KPI strip with trends, monthly chart (`server/insights.ts`, `/api/dashboard/summary`, `/api/admin/dashboard`), promo card, activity timeline, recent tables.
- **Wallet merged**: «الكريدت» and «الدفع والطلبات» are now one page, `/dashboard/credits` (tabs `?tab=packages|ledger|orders`), with best-value package highlight and a "how payment works" guide. `/dashboard/billing` redirects to the orders tab.
- **Order page** rebuilt: progress steps (اطلب ← حوّل ← ارفع الإثبات ← مراجعة وتفعيل), copyable transfer tiles, drop-zone style proof upload, order summary sidebar.
- **Landing page** rebuilt with an illustrative product preview (clearly labeled as an example), bento features, steps, journeys, transparent limits, FAQ.
- *fixed* `components/public/product-preview.tsx` marked `"use client"`: it passes a `format` function to `BarChart`, which a server component can't do. *fixed* missing `jobHref` export in `components/dashboard-app/shared.tsx`.
