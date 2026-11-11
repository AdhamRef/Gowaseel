# Audience plans (AI-assisted onboarding)

The public funnel is now: `/start` (2 steps) → `/start/plan/[id]` (configuration + Strategy Reveal + pricing) → signup → payment → the paid campaign runs the saved plan exactly once.

## Flow

| Step | Route / code | Network |
|---|---|---|
| 1. Business: field, what you offer, target companies (taxonomy types + custom text) | `components/funnel/start-flow.tsx` | none (autosaved to the browser draft) |
| 2. Area (governorate/city keys) + priority (4 objectives) | same | none |
| «جهّز خطتي» | `POST /api/plans` (or `PUT /api/plans/[id]` for this browser's unpaid plan) | saves the answers, **no AI** |
| Configuration | `POST /api/plans/[id]/generate` from `components/funnel/plan-view.tsx` | **the only AI call** (at most once per new answers) |
| Strategy Reveal + pricing | `/start/plan/[id]`, `/dashboard/plans/[id]` | `GET /api/plans/[id]` only |
| Clarification answer | `POST /api/plans/[id]/clarify` | deterministic, no AI |
| Buy | `/dashboard/credits?package=…&plan=…` → `POST /api/checkout { audiencePlanId }` | order snapshots the plan id |
| Payment confirmed | `approveOrder` (Vodafone Cash) / Paymob webhook → `server/plans/launch.ts` | one `SearchJob`, key `plan_<id>_<attempt>` |

Anonymous visitors own plans through an httpOnly `gw_plan` cookie (only its sha256 is stored). `/start/continue?plan=…` claims them after signup (`POST /api/plans/claim`), completes onboarding through the existing apply-draft endpoint (rebuilding the draft from the plan if this browser has none), then opens checkout for the chosen package, the free preview, or the plan.

## Data model (`prisma/schema.prisma`, additive — needs `prisma db push`)

- `AudiencePlan`: inputs, **private** `config` (categories, search phrases, objective), customer-facing `presentation`, schema/prompt versions, fingerprint, status (`DRAFT → CONFIGURING → READY → PAYMENT_PENDING → PAID → GENERATING → COMPLETED`, plus `FAILED`/`CANCELED`), lock, links to order / campaign / profile.
- `AudienceConfigCache`: shared, identity-free cache keyed by the answers' fingerprint (30-day TTL).
- `SearchJob.audiencePlanId`, `AiUsageEvent.cached`, `DataCenterGrant.source|tier|orderId` (grantedById now optional).

## What the AI may and may not do

The model (config `audience.model`, default `gpt-5-nano`, strict JSON schema, `max_completion_tokens` 900, 20 s timeout, 1 retry) only proposes:
- categories — constrained by a JSON-schema **enum** of ≤40 taxonomy keys pre-selected from the answers;
- search phrases — kept only if they match a taxonomy phrase of a chosen category or the customer's own words (`server/plans/compile.ts`);
- wording — rejected (deterministic copy used instead) if it names a data source, claims need/purchase intent, promises decision-makers, guarantees, links or invented numbers (`planTextViolations`);
- one clarification kind from a fixed list (answered deterministically).

Filters are **never** chosen by the AI: the customer's priority maps to criteria (`server/plans/objectives.ts`), intersected with what the live source supports (`server/plans/capabilities.ts`):

| Priority | Criteria |
|---|---|
| اختار لي الأنسب لنشاطي | listed phone · closed businesses excluded · owner-claimed listings first |
| فرص لتحسين الظهور الرقمي | listed phone · closed excluded · businesses with no listed website first (ordering only) |
| حضور وتقييمات قوية | listed phone · closed excluded · 4★+ first (prefer mode, never excludes) |
| أكبر نطاق | listed phone only |

Low ratings / few reviews are never used as a signal. Max rating, max reviews, review-recency and website checks are not offered (unsupported or paid extras).

## Cost controls

One call per genuinely new plan; reopening, editing, pricing, checkout and dashboard rendering never call the AI. Same user + same answers reuse the plan; identical answers from anyone hit the shared cache (0 tokens). In-flight lock prevents double-click duplicates. Quotas (config `audience`): 5 AI plans per user/day, 5 per hashed IP/day for visitors, 2 regenerations per plan; over quota, AI off, budget reached or model failure → free deterministic plan (never an error). Global daily/monthly caps reuse the `ai` budget. Every call (and cache hit) is logged as `AiUsageEvent` feature `AUDIENCE_PLAN`.

## Exactly-once paid launch

`launchPaidPlan(orderId)` runs only for an `APPROVED` order that snapshots an owned plan. It compiles the saved plan (requested count = the order's companies), and calls `createSearchJob` with key `plan_<planId>_<attempt>` (attempt = campaigns already run for the plan), so repeated approvals, webhook retries and double clicks return the same job. Criteria are never relaxed; a short campaign ends `PARTIAL` with unused credits released. If the start fails, the plan stays `PAID` with the credits in the wallet and the customer gets «ابدأ الحملة» (`POST /api/plans/[id]/launch`).

## Admin

`/admin/ai` → «خطط الاستهداف»: model, prices, token/timeout, quotas, cache TTL. `/admin/settings` → «الدفع بالكارت (Paymob)»: on/off and base URL (credentials in env).
