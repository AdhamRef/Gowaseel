# جو واصل — Conversion Transformation (strategy)

Spec: `docs/GOWASEL_CONVERSION_MASTER_SPEC.md` · Plan: `IMPLEMENTATION_PLAN.md` · Tracker: `PROGRESS.md`
Copy deck (single source of customer-facing text): `content/copy/*.ts`

Decisions in force: brand «جو واصل»; configure before signup; labelled example before signup + free masked real preview after; individuals in footer only; Meta behind env + consent; credits never expire; in-house A/B.

---

## 1. Current website structure

Marketing `/`, `/for-business`, `/for-individuals`, `/pricing`, `/contact`, legal pages · Auth `/auth/signup`, `/auth/signin` · Onboarding `/onboarding` (journey picker), `/dashboard/onboarding` (profile wizard) · App `/dashboard`, `/dashboard/campaigns/new`, `/dashboard/results/[id]`, `/dashboard/jobs`, `/dashboard/prospects`, `/dashboard/lists`, `/dashboard/credits`, `/dashboard/billing/[orderId]`, `/dashboard/profile`, `/dashboard/settings`.

## 2. Current funnel

```
Ad → / → «ابدأ مجانًا» → /auth/signup → /onboarding (journey) → /dashboard/campaigns/new
   (asks "what do you sell" again) → estimate (login only) → /dashboard/credits
   → /dashboard/billing/[id] → transfer + screenshot → admin approval → user must find the campaign again
```

## 3. Friction points

| # | Friction | Fix (phase) |
|---|---|---|
| F1 | Account required before any value | Public builder `/start` + labelled preview (3) |
| F2 | Same 3 questions asked up to 3 times | One draft carried through signup; one onboarding (3) |
| F3 | Campaign lost while paying | `returnTo` on order; approval links back (4) |
| F4 | Packages not matched to need | `recommendPackage()` (4) |
| F5 | Free preview hidden in step 4 | Offered right after signup for the drafted campaign (3) |
| F6 | Individuals split the message | Footer only (2) |
| F7 | No ad message match; UTMs lost | `/for/[slug]` + UTM capture (2, 6) |
| F8 | Empty dashboard for new users | State-driven home (5) |
| F9 | Thin waiting states | Stage copy + "what happens next" (4, 5) |

## 4. Missing trust elements

Current-product screenshots (hero shows the old dashboard) · "what happens on failure" stated on marketing pages · credit expiry stated · data sources explained publicly · AI limits stated where the AI output is shown (already in app, missing on marketing).

## 5. Weak / generic copy

Generic lines on `/` and `/for-business` ("كل اللي محتاجه…", "أدوات بسيطة وواضحة") · mixed nouns for the same thing (جدول/حملة/بحث, سجل/صف/شركة, التصنيف/نوع النشاط) · "كريدت" used without explanation on public pages · CTAs vary per section ("ابدأ مجانًا", "ابدأ أول حملة", "شوف الأسعار"…).

## 6. New sitemap

```
/                         Homepage (11-section story)
/for/[slug]               Ad landing pages: marketing-agencies, cctv-security, software-companies, b2b-suppliers
/start                    Public campaign builder (5 screens, no login)
/start/preview            Labelled campaign preview → signup / continue
/pricing                  Goal-based packages + how credits work + payment
/auth/signup, /auth/signin
/dashboard                State-driven home
/dashboard/campaigns/new  Builder (applies the draft; skips answered steps)
/dashboard/results/[id]   Campaign results + AI panel
/dashboard/prospects, /dashboard/lists, /dashboard/jobs
/dashboard/credits        Balance, recommended package, orders, ledger
/dashboard/billing/[id]   Payment steps + status → returns to campaign
/dashboard/profile        Edit business profile(s)
/contact, legal pages; /for-individuals (footer only); /for-business → redirects to /
/onboarding               Retired for new users (kept as a pass-through for legacy accounts)
```

## 7. New funnel

```
Meta ad (utm_*) → /for/[slug] or /  ─┐
                                      ├→ /start (seller → offer → target → area → summary)   [no login, draft in browser]
Home mini-builder (3 fields) ─────────┘        ↓
                                   /start/preview (labelled example for THIS campaign)
                                               ↓ «كمّل حملتك وشوف النتايج»
                         /auth/signup (shows the drafted campaign; consent here)
                                               ↓ draft applied: profile created
                       /dashboard/campaigns/new (opens at "العدد والنوع")
                         ├─ has balance → start campaign
                         ├─ free preview → masked real results
                         └─ short → recommended package → order (returnTo) → transfer + proof
                                     → pending (status everywhere) → admin approval
                                     → notification «باقتك اتفعلت — كمّل حملتك» → builder prefilled
                                               ↓
                     results + openers → statuses → export → repeat suggestion (same offer, new area/type)
```

## 8. Homepage content architecture

| # | Section | Job | Copy key |
|---|---|---|---|
| 1 | Hero (A/B headline + CTA), product screenshot, 3 pillars | What/for whom/what you get/next | `HOME.hero`, `HERO_VARIANTS`, `CTA_VARIANTS` |
| 2 | Problem + manual vs جو واصل workflow | Problem recognition, opportunity cost | `HOME.problem` |
| 3 | Mini builder (offer, target, area) → `/start` | Commitment through progress | `HOME.demo` |
| 4 | Difference (3 benefits; facts vs AI) | Value | `HOME.difference` |
| 5 | Before/after record | Make added value tangible | `HOME.beforeAfter` |
| 6 | Industry examples → `/start?industry=` | Personal relevance | `HOME.industries`, `INDUSTRIES` |
| 7 | 3 steps | Low effort | `HOME.how` |
| 8 | Product proof (real screenshots + sources) | Trust | `HOME.proof` |
| 9 | Pricing (live packages) | Clarity | `HOME.pricing`, `PRICING` |
| 10 | FAQ (objections) | Risk reduction | `FAQ` |
| 11 | Final CTA | Action | `HOME.final` |

One primary CTA (A/B text) repeated; one secondary ("شوف بيشتغل إزاي" → #how). Removed: use-cases grid for individuals, numbers band without evidence, duplicate pricing teaser.

## 9. Onboarding architecture

Screens: seller (chips from `INDUSTRIES` + custom) → offer → target (categories + keywords) → area (governorate + optional city) → summary sentence → preview. Each screen: one question, progress, back, autosave (`lib/client/campaign-draft.ts`, localStorage, versioned). Prefill sources: home mini-builder, `/for/[slug]`, `?q=`. After signup: draft → `POST /api/profiles` (business name asked once at signup or derived), builder opened at "العدد والنوع". Terms consent moves into signup; `/onboarding` journey picker skipped for drafted users (`hasCompletedOnboarding` set on signup).

## 10. Pricing architecture

Read `CreditPackage` (`listEnabledPackages`). Each card: goal line (`PRICING.goals[key]`), total price, quantities (`PRICING.units`), one-time, no expiry, payment method. Recommendation: smallest enabled package with `credits ≥ requested`, `aiInsights ≥ requested` (AI mode) and `deepResearch ≥ research`; tie → lowest price; badge `PRICING.recommended`. Shown in builder (insufficient), preview, `/pricing?count=`, credits page. "How credits work" block from `PRICING.explainCredits`.

## 11. Analytics events

| Event | Where fired | Key props |
|---|---|---|
| landing_page_view | marketing pages (client) | page, slug, variant, utm |
| primary_cta_click | hero/final/landing CTAs | location, variant |
| onboarding_started | `/start` first screen view | source (home/landing/direct) |
| onboarding_step_completed | each `/start` screen | step, value_type (no free text) |
| campaign_configured | summary screen | target_type, governorate, mode |
| preview_viewed | `/start/preview`, real preview job page | kind (example/real) |
| registration_completed | server, after signup | method, had_draft |
| package_viewed | pricing card impressions / credits page | package_key, recommended |
| package_selected | checkout click | package_key, recommended |
| payment_started | order created (server) | package_key, amount |
| payment_proof_submitted | proof upload (server) | order_ref |
| payment_approved | approval transaction (server) — Meta Purchase | amount, package_key, event_id |
| first_campaign_completed | first job settled COMPLETED/PARTIAL (server) | mode, delivered |
| first_export_completed | first export (server) | format |
| repeat_purchase_completed | 2nd+ approved order (server) | n |

No phone numbers, emails (unhashed), free-text offers or result rows in events. Purchase = approval only.

## 12. Implementation checklist

See `PROGRESS.md` (phases 1–7).

---

## Appendix A — Glossary

Source of truth: `content/copy/glossary.ts` (`GLOSSARY`). Key rules: «حملة» not جدول/طلب · «شركة» not سجل/صف/ليد · «نوع النشاط» not التصنيف · «فكرة البيع» not فرصة مؤكدة · «رسالة البداية» not رسالة تلقائية · «رصيد الشركات / رصيد التحليلات» on public pages, «كريدت» only next to a number.

## Appendix B — Microcopy rewrite map

| Area | Files | Rewrite source |
|---|---|---|
| Campaign nouns (جدول → حملة, صف/سجل → شركة) | `app/dashboard/{page,jobs,lists,lists/[id],prospects,results/[id]}`, `components/dashboard-app/job-detail.tsx`, `export-buttons.tsx` | `GLOSSARY` |
| Category wording (التصنيف → نوع النشاط) | `components/dashboard-app/workspace.tsx`, `/pricing`, `/for-business`, `product-preview.tsx` | `GLOSSARY.targetType` |
| "ليد" | `/dashboard/credits`, `/`, `/terms` (legal: keep meaning, rename) | `GLOSSARY.company` |
| Errors / job notices | `lib/client/format.ts` (`ERROR_CODE_AR`), `components/dashboard-app/shared.tsx` (`errorMessage`) | `ERRORS`, `errorText()` |
| Empty states | dashboard pages above, `components/kit` usages | `EMPTY` |
| Payment statuses & steps | `components/dashboard-app/order-detail.tsx`, `/dashboard/credits` | `PAYMENT` |
| Dashboard states & repeat prompts | `app/dashboard/page.tsx` | `DASHBOARD` |
| Pricing | `/pricing`, home pricing, credits packages | `PRICING` |
| Onboarding & preview | new `/start`, `/start/preview`, builder | `ONBOARDING`, `PREVIEW` |
| Auth | `components/auth/sign-up-card.tsx`, `sign-in-card.tsx` | phase 4 |

## Appendix C — Honest-claims checklist

May say (implemented): discovery by type + governorate/city/district · available contact data with source + last-checked date · duplicates not charged · AI relevance + opportunity + editable WhatsApp/email opener (when AI enabled) · observed vs inferred evidence · deep research of company websites (quota) · statuses, lists, CSV/XLSX export · free masked preview · reserve-and-release; AI units returned on failure · credits don't expire · one-time Vodafone Cash payment with manual review.

Must NOT say: guaranteed customers/sales · knows who wants to buy · automatic/bulk sending · delivery-time promises ("خلال 24 ساعة") · result counts before a search runs · approval-time estimates · testimonials, client logos, ratings, usage numbers (none verified) · "data verified/confirmed" · discounts or urgency that don't exist.

Every illustration shows `GLOSSARY.example` («مثال توضيحي»).
