# Gowasel (جو واصل)

Egypt-first **business discovery & opportunity research** SaaS. Two journeys share one data engine:

- **Individuals** (students, graduates, freelancers) discover organizations to research and approach professionally. Discovery is *not* evidence of an open vacancy.
- **Businesses** (agencies, sales teams, suppliers) discover and qualify potential customers by category, governorate/city/district and data completeness.

Plus a standalone course («من المهارة للفرصة», 199 EGP configurable) that includes 50 trial credits (configurable) once a paid order is **manually approved**.

**Phase 1 — AI-Assisted B2B Prospecting.** Customers describe what they sell (a reusable *business profile*), pick who and where to target, and get a campaign: real available business data plus, per business, an AI-generated relevance reason, sales angle and an editable WhatsApp/email opener. Evidence is labelled *observed* vs *industry inference*; the engine never invents problems, metrics or purchase intent. "Basic Leads" (data only) remains available. Checklist and design: [`GOWASEL_PHASE1_IMPLEMENTATION.md`](GOWASEL_PHASE1_IMPLEMENTATION.md).

> Honest-status summary lives in [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md). Read it before launching.

### AI prospecting in one paragraph

A campaign is a `SearchJob` with `productMode = AI_PROSPECTING`. Creating it reserves lead credits **and** one AI-insight unit per requested lead (plus any deep-research units) in one transaction — packages grant these allowances on admin-approved Vodafone Cash payments. The worker scrapes and settles lead credits as before, then runs a separate AI phase (`server/ai/engine.ts`): optional deep research of the business's own website, batched OpenAI calls with strict JSON schema + Zod validation + guardrails, per-campaign/daily/monthly AI budgets, then settles AI units exactly once (delivered = charged, the rest released). An AI outage never re-runs scraping and never charges for undelivered insights.

## Brand

Palette from the sign-in/sign-up design, exposed as Tailwind colors and CSS variables (`app/globals.css`):

| Token | Hex | Use |
|---|---|---|
| `brand-navy` | #0D1164 | headings, primary surfaces, active nav |
| `brand-plum` | #640D5F | depth, hover, wordmark gradient |
| `brand-magenta` | #EA2264 | accent, links, focus rings |
| `brand-coral` | #F78D60 | warm accent, gradients |

Utilities: `.brand-canvas` (page background), `.brand-cta` (magenta→coral buttons — the default `<Button>`), `.brand-text` (wordmark), `.brand-chip` (icon badges). Logo: `<Logo />` from `components/brand/logo.tsx`.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript strict · Tailwind v4 + shadcn/ui · NextAuth v4 (credentials + optional Google) · Prisma 6 + MongoDB (replica set) · BullMQ + Redis (optional; MongoDB poller fallback) · Zod · libphonenumber-js · ExcelJS · pino · Vitest + mongodb-memory-server · Playwright.

## Layout

| Path | What |
|---|---|
| `server/` | All domain logic (shared by web and worker): credits ledger, search jobs, providers, discovery pipeline, payments, course, storage, retention |
| `worker/index.ts` | Separate long-running worker process (BullMQ consumer + Mongo poller + retention + `/healthz`) |
| `app/api/**` | Route handlers (thin: auth → Zod → service) |
| `app/(public pages)`, `app/dashboard/**`, `app/admin/**` | UI |
| `prisma/schema.prisma` | Data model |
| `components/brand/`, `app/globals.css` | Brand identity: logo (`public/GWLogo.png`), palette tokens, CTA/canvas utilities |
| `_legacy/` | Archived previous lead-request (ticket) service — not built or deployed; see `_legacy/README.md` |
| `tests/unit`, `tests/integration`, `tests/e2e` | Tests |
| `docs/` | Architecture, provider rights, Vodafone Cash guide, cost/switching guide, adapter contract, deployment runbook |

## Local setup

Requirements: Node 22+, a MongoDB **replica set** (Atlas, or `docker compose up mongo`), optionally Redis.

```bash
cp .env.example .env            # set AUTH_SECRET, DATABASE_URL, ...
npm install                     # .npmrc sets legacy-peer-deps (React 19 + older shadcn deps)
npx prisma db push              # creates collections + indexes (MongoDB has no migrations)
npm run db:seed                 # providers, routing policy, packages, course (create-only, idempotent)
npm run dev                     # web on :3000
npm run dev:worker              # worker (separate terminal)
```

Create an account at `/auth/signup`, then promote it: `npm run admin:promote -- you@example.com`.

Fresh databases start on the **demo** provider (fictitious, labeled data; never charges credits in production). Real providers stay disabled until you complete the rights checklist and configure verified pricing + spending caps in `/admin/providers`.

Vodafone Cash checkout is **disabled** until an admin sets the destination wallet in `/admin/settings`.

AI prospecting is **disabled** until you set `OPENAI_API_KEY` (web + worker) and enable it in `/admin/ai` after checking the model name and your vendor's current token prices there. Demo campaigns use a clearly-labelled template insight and never call the API.

Docker alternative: `docker compose up -d --build`, then `docker compose exec web npx prisma db push && docker compose exec web npm run db:seed`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm run test:unit` | Pure unit tests (fast) |
| `npm run test:integration` | Real MongoDB replica set in memory; vendors mocked; refuses to run against a non-local DB |
| `npm test` | Both |
| `npm run test:e2e` | Playwright against a running, disposable environment (see `playwright.config.ts`) |
| `npm run build` / `npm start` | Production web |
| `npm run worker` | Production worker |
| `npm run db:push` / `npm run db:seed` | Schema indexes / catalog seed |

## Docs

- [Architecture & data flow](docs/ARCHITECTURE.md)
- [Provider rights checklist](docs/PROVIDER_RIGHTS_CHECKLIST.md)
- [Provider adapter contract](docs/PROVIDER_ADAPTER_CONTRACT.md)
- [Provider cost optimization & switching](docs/PROVIDER_COST_GUIDE.md)
- [Vodafone Cash manual payments & admin verification](docs/VODAFONE_CASH_GUIDE.md)
- [Deployment & admin runbook](docs/DEPLOYMENT.md)
- [Changelog for this build](docs/CHANGELOG_SAAS.md)
- Legal templates (`/privacy`, `/terms`, `/acceptable-use`) are **drafts requiring Egyptian legal review**.
