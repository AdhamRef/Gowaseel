# Gowasel — Conversion Transformation: Implementation Plan

Source: `docs/GOWASEL_CONVERSION_MASTER_SPEC.md` · Status: **approved 2026-10-22** · Progress: `PROGRESS.md`

Decisions recorded below (owner answers 2026-10-22).

---

## 0. Audit summary (current state, 22 Oct 2026)

### 0.1 Sitemap today

| Area | Routes |
|---|---|
| Marketing | `/` (new landing design), `/for-business`, `/for-individuals`, `/pricing`, `/contact`, `/privacy`, `/terms`, `/acceptable-use` |
| Auth | `/auth/signup`, `/auth/signin` (`/register`, `/login` redirect there) |
| Onboarding | `/onboarding` (journey picker: individual vs business + optional first search), `/dashboard/onboarding` (business-profile wizard) |
| Campaign | `/dashboard/campaigns/new` (5-step builder; `/dashboard/search` redirects), `/dashboard/results/[id]` (table + AI panel), `/dashboard/jobs`, `/dashboard/prospects`, `/dashboard/lists` |
| Money | `/dashboard/credits` (balances, packages, orders, ledger), `/dashboard/billing/[orderId]` (Vodafone Cash order + proof upload) |
| Account | `/dashboard/profile`, `/dashboard/settings` |
| Admin | payments, packages, providers, AI, jobs, users, data, privacy, settings, audit |

### 0.2 Funnel today

```
Ad/organic → / (generic) → "ابدأ مجانًا" → /auth/signup (account first)
 → /onboarding (journey + optional category/governorate)
 → /dashboard/campaigns/new (asks "what do you sell" AGAIN, then who/where/how)
 → live credit estimate (logged-in only)
 → insufficient credits → /dashboard/credits → package → /dashboard/billing/[id]
 → transfer + screenshot → admin approval → back to builder (user must find it again)
 → results table + AI panel → export
```

### 0.3 Friction points found

1. **Registration before value.** Nothing about the visitor's own business is configurable before signup; the estimate API (`/api/search/estimate`) requires a session.
2. **Three overlapping onboarding flows** (`/onboarding` journey picker, `/dashboard/onboarding` profile wizard, inline quick-profile in the builder). Users repeat "what do you sell" / "who" / "where".
3. **Lost context around payment.** After "insufficient credits" the user goes to the credits page; after approval nothing returns them to the campaign they were building.
4. **No package recommendation.** Packages are listed, not matched to the requested campaign size.
5. **Preview mode is hidden** inside the builder's step 4 and framed as "masked data", not as a value preview.
6. **Individual journey dilutes the B2B message** (home, header, onboarding all split attention).
7. **No message match for ads.** One generic `/for-business` page; no industry pages; UTM parameters are dropped.
8. **Waiting states are thin.** Payment "pending" and job progress exist but there is no "what happens next" guidance or return path.
9. **Empty dashboard for new users** focuses on KPIs that are all zero.

### 0.4 Trust gaps

- Hero image shows the **old** ticket-style dashboard (`public/landing/hero-laptop.png`), not the current product.
- No explicit page/section for "what happens if a search or AI fails" (behaviour exists in code: unused credits/AI units are released).
- Credit expiry: UI says "الرصيد مش بينتهي بمدة" — must be confirmed as business policy (see Decision D6).
- Data sources are named only inside the app, not on marketing pages.

### 0.5 Copy issues

- **Brand inconsistency:** UI uses «جو واصل», the spec uses «جواسل». Needs one spelling everywhere (D1).
- Mix of "جدول / حملة / بحث / سجل / صف / شركة" for the same concepts; "كريدت" unexplained on marketing pages.
- Several generic lines ("كل اللي محتاجه علشان…", "أدوات بسيطة وواضحة").

### 0.6 Analytics today

Only `@vercel/analytics` page views. No product events, no UTM capture, no Meta Pixel/CAPI, no consent handling, no funnel report.

### 0.7 What genuinely exists and can be marketed

Business discovery by category + governorate/city/district · available contact data with source + last-checked date · de-duplication · AI opportunity insight + editable WhatsApp/email opener (when `OPENAI_API_KEY` set and AI enabled) · deep research of company websites (quota) · prospect statuses · lists · CSV/XLSX export · free masked previews · credits reserved and only charged on delivery; AI units released on failure · Vodafone Cash with manual approval.
**Not available, must not be advertised:** automatic/bulk messaging, guaranteed delivery times, buying-intent prediction, customer testimonials/logos, result counts before a search runs.

---

## Decisions needed before implementation

| # | Decision | Decision taken |
|---|---|---|
| D1 | Arabic brand spelling | ✅ **«جو واصل»** everywhere (spec copy saying «جواسل» is adapted). |
| D2 | Allow campaign configuration **before** registration | ✅ Yes — localStorage draft carried through signup (default accepted). |
| D3 | Pre-signup preview | ✅ Labelled illustrative example before signup + existing free masked **real** preview after signup (provider cost per new account accepted). |
| D4 | Individual journey | ✅ Removed from header, homepage and onboarding; `/for-individuals` in footer only. |
| D5 | Meta Pixel + Conversions API | ✅ Build behind `META_PIXEL_ID` / `META_CAPI_TOKEN` + consent banner; owner adds IDs later. |
| D6 | Credit expiry policy | ✅ Credits and allowances do not expire (current behaviour; default accepted). |
| D7 | Hero/product screenshots | ✅ Render a new screenshot from a local demo-data preview (default accepted). |
| D8 | A/B testing scope | ✅ In-house cookie A/B; Experiments A (hero) + B (CTA) first (default accepted). |

---

## Phase 1 — Conversion strategy & complete Arabic copywriting

**Goal:** one coherent message, vocabulary and copy deck before touching layouts.

**Deliverables**
1. `GOWASEL_CONVERSION_TRANSFORMATION.md` — the spec's required strategy doc: audit (from §0), new sitemap, new funnel, page-by-page content architecture, pricing architecture, analytics events, checklist.
2. **Terminology glossary** (in that doc): حملة (campaign), شركة (result row), بيانات التواصل المتاحة, فكرة البيع (opportunity angle), رسالة البداية (opener), رصيد الشركات / رصيد التحليلات / بحث متعمق (credit units), معاينة مجانية, باقة.
3. **Copy deck** `content/copy/` (typed TS modules, single source of truth):
   - `home.ts`, `industries.ts` (4–5 audiences), `onboarding.ts`, `preview.ts`, `pricing.ts`, `payment.ts`, `dashboard.ts`, `empty-states.ts`, `errors.ts`, `faq.ts`.
4. **Microcopy rewrite list**: every button, placeholder, validation, empty/loading/error/success string in the customer journey, mapped to file + key.
5. Honest-claims checklist (what each page may/may not say), referencing §0.7.

**Dependencies:** D1, D4, D6.

**Affected files:** new `GOWASEL_CONVERSION_TRANSFORMATION.md`, new `content/copy/*.ts`; no runtime changes yet.

**Acceptance criteria**
- Every customer-facing concept has exactly one Arabic term in the glossary.
- Every claim in the copy deck maps to an implemented capability (§0.7) or is removed.
- No invented numbers, testimonials, logos, timers or guarantees.
- Copy reviewed for natural Egyptian Arabic (no literal translations).

---

## Phase 2 — Homepage & marketing website

**Goal:** a homepage that demonstrates the product, plus a small set of ad-matched landing pages.

**Deliverables**
1. **Homepage rebuild** (keeps the current visual language) in this order:
   Hero (spec §7.1, real product screenshot) → Problem recognition with *manual vs Gowasel workflow* comparison → **Mini campaign builder** (service / industry / governorate → illustrative preview, hands off to Phase 3 flow) → Product difference (3 benefits, facts vs AI clearly separated) → **Before/After record** (plain lead vs Gowasel result) → Industry examples (each opens a preconfigured campaign) → How it works (3 steps) → Product proof (real screenshots + data-sources explanation) → Pricing (live packages) → Objection-handling FAQ → Final CTA.
2. **Industry landing pages** (`/for/[industry]`, config-driven, 4 initial): marketing agencies, software companies, CCTV installers, B2B suppliers. Each: relevant headline/problem/example/CTA, same truthful capabilities.
3. **Header/footer IA**: نوعين CTA max (primary "ابدأ دور على عملاء محتملين"/variant, secondary "شوف بيشتغل إزاي"); individuals moved to footer (D4).
4. `/for-business` merged into the homepage story or redirected to the best-fitting industry page; `/pricing` rewritten (see Phase 4).
5. **Real product screenshots** (D7) in `public/landing/`.
6. UTM capture on every marketing page (stored first-touch + last-touch in a first-party cookie; consumed in Phase 6).
7. SEO basics: per-page metadata, OG images, sitemap.xml/robots for marketing routes.

**Dependencies:** Phase 1 copy; D7 screenshots; mini-builder hand-off contract from Phase 3.

**Affected files:** `app/page.tsx`, `components/public/home/*` (new sections: `mini-builder.tsx`, `workflow-compare.tsx`, `before-after.tsx`, `industry-grid.tsx`, `product-proof.tsx`), `app/for/[industry]/page.tsx` (new), `content/industries.ts`, `components/public/site-header.tsx`, `site-footer.tsx`, `app/for-business/page.tsx`, `app/for-individuals/page.tsx`, `app/sitemap.ts`, `app/robots.ts`, `lib/public/utm.ts` (new), `public/landing/*`.

**Acceptance criteria**
- Hero answers what / who / what you get / next step above the fold on 375px and 1440px.
- Mini-builder works without login, makes **no** provider/AI calls, and lands in the Phase 3 flow with answers preserved.
- Every illustrative example carries a visible "مثال توضيحي" label.
- Each industry page shows an industry-specific example and its CTA preselects that industry.
- Lighthouse (mobile) Performance ≥ 85, Accessibility ≥ 95 on `/` and one industry page; RTL correct; no horizontal scroll at 320px.
- Max two CTA styles per viewport.

---

## Phase 3 — Onboarding & interactive campaign preview

**Goal:** a guided conversation that builds the first campaign **before** registration, then shows a genuine/labelled preview.

**Deliverables**
1. **Public campaign builder** `/start` (one question per screen, progress, back, autosave):
   1. «إنت بتبيع إيه؟» (examples + custom) → 2. «إيه أهم خدمة عايز تجيبلها عملاء دلوقتي؟» → 3. «مين الشركات اللي تحب تشتغل معاها؟» → 4. «تحب تستهدف أنهي منطقة؟» → 5. «تمام، دي الحملة اللي هنجهزهالك» (personalised summary) → CTA «شوف شكل النتائج».
   Prefill from mini-builder, industry pages and `?q=`.
2. **Draft continuity** (`lib/client/campaign-draft.ts`): localStorage draft + version; survives signup (email or Google). After first login the draft is applied automatically: business profile created, builder opened at the "how many / mode" step. No repeated questions.
3. **Preview screen** `/start/preview`:
   - Campaign summary in the customer's words.
   - **Illustrative** sample rows + AI opportunity + opener **generated from templates for the chosen industry/offer**, labelled «مثال توضيحي — مش نتايج حقيقية».
   - Plain-lead vs AI-prospecting comparison.
   - What a package unlocks for *this* campaign size.
   - CTA «كمّل حملتك وشوف النتائج» → signup (or straight to package if logged in).
4. **Consolidate onboarding:** retire `/onboarding` journey picker for business users (terms acceptance moves into signup/first-run); `/dashboard/onboarding` profile wizard becomes "edit profile" only. Middleware updated so a draft-holding new user lands in the builder, not a picker.
5. **Post-signup real preview (optional, D3):** one free masked preview of the configured campaign using the existing `PREVIEW` mode, clearly labelled as partial data.

**Dependencies:** Phase 1 copy, D2, D3, D4; Phase 2 mini-builder contract.

**Affected files:** `app/start/page.tsx`, `app/start/preview/page.tsx` (new), `components/funnel/*` (new: steps, summary, preview), `lib/client/campaign-draft.ts` (new), `server/campaigns/prefill.ts` (accept draft), `server/campaigns/preview-templates.ts` (new, deterministic illustrative content per industry), `components/auth/sign-up-card.tsx`, `components/auth/onboarding-card.tsx`, `app/onboarding/page.tsx`, `middleware.ts`, `app/api/account/onboarding/route.ts`, `components/dashboard-app/campaign-builder.tsx` (accept applied draft, skip answered steps), `app/dashboard/onboarding/page.tsx`.

**Acceptance criteria**
- A logged-out visitor completes steps 1–5 and sees the preview without creating an account; zero provider/AI requests are made (verified in tests).
- After signup (email and Google), the visitor is never asked again for service/industry/location; the profile exists and the builder opens on the next unanswered step.
- Refreshing any step keeps answers; back navigation works; progress is visible.
- Preview never shows a number of results or company names presented as real.
- Unit tests for draft serialisation/migration and template preview content; integration test: draft → signup → profile + prefilled builder.

---

## Phase 4 — Registration, pricing, credits & payment UX

**Goal:** register without losing progress, understand exactly what is bought, pay with confidence, and get back to the campaign automatically after approval.

**Deliverables**
1. **Signup continuity:** signup page shows the draft campaign summary ("بعد ما تعمل حسابك هنكمّل حملة: مطاعم في الجيزة"); terms consent captured here; Google path identical.
2. **Package recommendation** (`server/campaigns/recommend.ts`): smallest package that covers the requested campaign (leads + AI units + research), with the reason shown; falls back to listing when nothing covers it. Used in builder (insufficient balance), preview, pricing, credits.
3. **Pricing page rewrite** (`/pricing` + home section): goal-based descriptions, included quantities (شركات / تحليلات / بحث متعمق / تصدير), one-time payment, expiry policy (D6), payment method + verification, what happens on failure (credits/AI units returned). Values always read from `CreditPackage`.
4. **"Insufficient balance" in-context flow:** builder shows exact shortfall + recommended package → checkout → order page keeps a `returnTo` campaign draft → after approval, notification + dashboard banner «باقتك اتفعلت — كمّل حملة مطاعم في الجيزة» returning to the builder with everything filled.
5. **Order/payment page UX** (`/dashboard/billing/[orderId]`): «فاضل خطوة وتبدأ حملتك», step indicator (اختار → حوّل → ارفع الإثبات → مراجعة), copy-to-clipboard for amount/number/reference, clear pending copy (spec §11), no estimated approval time, status always visible from the sidebar balance card.
6. **Post-approval experience:** approval notification links to the pending campaign; credits page shows what the new balance enables.
7. Microcopy pass for credits, ledger, orders, errors (`INSUFFICIENT_CREDITS`, `CHECKOUT_DISABLED`, etc.).

**Dependencies:** Phase 1 copy, Phase 3 draft, D6.

**Affected files:** `components/auth/sign-up-card.tsx`, `app/auth/signup/page.tsx`, `app/pricing/page.tsx`, `app/dashboard/credits/page.tsx`, `components/dashboard-app/order-detail.tsx`, `app/dashboard/billing/[orderId]/page.tsx`, `server/payments/orders.ts` (store `returnTo` in order `itemSnapshot` — additive JSON, no schema change), `server/payments/review.ts` (approval notification link), `server/campaigns/recommend.ts` (new), `components/dashboard-app/campaign-builder.tsx`, `lib/client/format.ts` (error text), `components/app/app-shell.tsx` (pending-order indicator).

**Acceptance criteria**
- Recommendation is deterministic and covered by unit tests (e.g. 50 leads + AI → Starter; 150 + 10 research → Growth).
- Prices/quantities on every page equal the admin-configured package values.
- Payment state machine and approval logic unchanged; existing payment integration tests still pass.
- No screen states a payment is confirmed before admin approval.
- After approval, one click from the notification/dashboard returns to the saved campaign with all answers filled.

---

## Phase 5 — Dashboard, empty states & retention

**Goal:** the dashboard always shows the next useful action.

**Deliverables**
1. **State-driven home** (`/dashboard`): new user → «جاهز تبدأ تدور على شركات تناسب خدمتك؟» + «جهّز أول حملة»; pending payment → status card; credits available → «رصيدك جاهز…» + new campaign; completed campaign → results summary (available contacts, saved, AI messages ready, export) + next action; insufficient credits → exact requirement + recommended package.
2. **Repeat-campaign prompts:** "same offer, different area/industry" suggestions built from the user's real past campaigns (spec §12 example), one-click prefilled builder.
3. **Results page guidance:** first-visit tips (how to use the opener, statuses, export); stage-based progress copy only where real stages exist (search running → de-dup → AI phase) — no fake percentages.
4. **Empty / loading / error states** rewritten across jobs, results, prospects, lists, credits, orders.
5. **Contextual upgrade prompts** only at decision points (insufficient balance, AI allowance exhausted, research quota 0) — never during unrelated actions.
6. Optional email: approval + campaign-ready notifications already exist; copy refreshed (SMTP credentials still pending — see IMPLEMENTATION_STATUS).

**Dependencies:** Phases 1, 4; `/api/dashboard/summary` extensions.

**Affected files:** `app/dashboard/page.tsx`, `app/api/dashboard/summary/route.ts`, `components/dashboard-app/*` (results-table, job-detail, insight-panel, shared), `app/dashboard/{jobs,prospects,lists,credits}/page.tsx`, `app/dashboard/results/[id]/page.tsx`, `components/kit/index.tsx` (EmptyState variants), `server/notify.ts` copy.

**Acceptance criteria**
- Each of the 5 user states renders the specified primary action (component tests with fixture summaries).
- Repeat suggestions only reference the user's real campaigns.
- No upgrade prompt appears outside the defined decision points.
- All empty states give a concrete next step.

---

## Phase 6 — Analytics & conversion tracking

**Goal:** a measurable funnel tied to **approved** revenue, privacy-respecting.

**Deliverables**
1. **First-party event pipeline:** `AnalyticsEvent` collection (additive Prisma model: name, anonymousId, userId?, sessionId, props JSON, utm, variant, createdAt) + `POST /api/events` (rate-limited, schema-validated, no PII payloads) + `lib/client/track.ts`.
2. **Events** (spec §15): landing_page_view, primary_cta_click, onboarding_started, onboarding_step_completed, campaign_configured, preview_viewed, registration_completed, package_viewed, package_selected, payment_started, payment_proof_submitted, **payment_approved (server-side, on admin approval)**, first_campaign_completed, first_export_completed, repeat_purchase_completed. Anonymous → user identity stitched at signup.
3. **Attribution:** first/last-touch UTM from Phase 2 cookie saved on the user at signup and on each order.
4. **Consent banner** (essential vs analytics/marketing); Meta Pixel loads only after consent.
5. **Meta Pixel + CAPI** (D5): PageView/Lead/InitiateCheckout client-side; **Purchase server-side on approval** with shared `event_id` for deduplication; hashed email only, no contact lists.
6. **A/B framework** (D8): `lib/experiments.ts` cookie assignment, `variant` on every event; Experiments A (hero) and B (CTA) wired.
7. **Admin funnel report** `/admin/funnel`: step counts & conversion rates per date range, UTM source and variant; cost per approved customer (ad spend entered manually), revenue per approved customer, repeat purchase rate.

**Dependencies:** Phases 2–5 (event call sites), D5, D8.

**Affected files:** `prisma/schema.prisma` (new `AnalyticsEvent`, optional `User.attribution` JSON — additive), `app/api/events/route.ts`, `server/analytics/*` (new: ingest, report, meta-capi), `lib/client/track.ts`, `lib/experiments.ts`, `components/public/consent-banner.tsx`, `app/layout.tsx`, `server/payments/review.ts` (server Purchase event), `app/admin/funnel/page.tsx`, `components/app/nav.ts`.

**Acceptance criteria**
- Each listed event fires exactly once per action (integration tests on server events; unit tests on client tracker).
- `payment_approved`/Meta Purchase fire only from the approval transaction, never on proof submission.
- No phone numbers, emails (unhashed) or result rows leave the server.
- Without consent, no Meta requests are made.
- Admin funnel numbers reconcile with raw event counts in a test fixture.

---

## Phase 7 — Complete QA & final optimisation

**Goal:** prove the full spec acceptance journey (§19) works, then polish.

**Deliverables**
1. **E2E (Playwright)** for the marketing-agency → restaurants in Giza journey: landing → builder (logged out) → preview → signup (no repeated answers) → recommended package → order → proof → admin approval → return to campaign → results + opener → export → repeat suggestion.
2. Responsive + RTL QA at 320 / 375 / 768 / 1024 / 1440; keyboard and screen-reader pass (WCAG 2.1 AA) on funnel pages.
3. Copy QA against the glossary and honest-claims checklist.
4. Performance pass (images, fonts, bundle) on marketing routes.
5. Full unit + integration suite, chunked typecheck, lint.
6. Final report (spec §20): before/after funnel, redesigned pages, final sitemap, copy changes, analytics events, tests performed, limitations, first A/B experiments.

**Dependencies:** Phases 1–6; a disposable environment (the dev server currently points at production — E2E and browser QA must run on a local/staging DB).

**Affected files:** `tests/e2e/*.spec.ts`, `tests/unit/*`, `tests/integration/*`, docs.

**Acceptance criteria**
- The §19 15-step journey passes end-to-end on staging.
- All automated suites green; typecheck/lint 0 errors.
- No fabricated data, claims or urgency anywhere in the funnel (manual checklist signed off).

---

## Sequencing & effort

| Phase | Priority | Depends on | Rough size |
|---|---|---|---|
| 1 Copy & strategy | P0 | D1, D4, D6 | M |
| 2 Homepage & landing pages | P0 | 1, D7 | L |
| 3 Onboarding & preview | P0 | 1, 2 (contract), D2, D3 | L |
| 4 Registration, pricing, payment | P0 | 1, 3, D6 | M |
| 5 Dashboard & retention | P1 | 1, 4 | M |
| 6 Analytics & experiments | P1/P2 | 2–5, D5, D8 | L |
| 7 QA & optimisation | — | all | M |

Phases 2 and 3 can run in parallel once Phase 1 and the hand-off contract are fixed.

## Guardrails (all phases)

- No destructive DB changes; schema additions only, optional fields.
- Payment approval, credit ledger and settlement logic are not modified, only their UI and notifications.
- Every illustrative example is labelled; no fake counts, testimonials, logos, timers or guarantees.
- Each phase ends with typecheck, lint and the relevant tests, and updates `PROGRESS.md`.
