# Gowasel Conversion Transformation — Progress

Plan: `IMPLEMENTATION_PLAN.md` · Spec: `docs/GOWASEL_CONVERSION_MASTER_SPEC.md`
Legend: ⬜ Not started · 🟨 In progress · ✅ Done · ⛔ Blocked

**Overall status:** Phases 1–7 ✅ complete (2026-10-22). Final report: `GOWASEL_FINAL_REPORT.md`. Remaining items are owner actions (see the Phase 6 notes and the report's §7).

## Decisions

| # | Decision | Status |
|---|---|---|
| D1 | «جو واصل» everywhere | ✅ decided |
| D2 | Configure before registration (localStorage draft) | ✅ decided |
| D3 | Labelled example pre-signup + free masked real preview after signup | ✅ decided |
| D4 | Individuals: footer only | ✅ decided |
| D5 | Meta Pixel + CAPI behind env vars + consent; IDs later | ✅ decided |
| D6 | Credits/allowances never expire | ✅ decided |
| D7 | New hero screenshot from local demo preview | ✅ decided |
| D8 | In-house A/B, Exp. A + B first | ✅ decided |

## Phase 1 — Conversion strategy & copywriting

| Task | Status |
|---|---|
| `GOWASEL_CONVERSION_TRANSFORMATION.md` (audit, sitemap, funnel, architectures, events) | ✅ |
| Terminology glossary | ✅ |
| Copy deck `content/copy/*` | ✅ |
| Microcopy rewrite list | ✅ |
| Honest-claims checklist | ✅ |

## Phase 2 — Homepage & marketing website

| Task | Status |
|---|---|
| Homepage rebuild (11 sections) | ✅ |
| Mini campaign builder (no API calls) | ✅ |
| Industry landing pages ×4 (`/for/[industry]`) | ✅ |
| Header/footer IA + CTA hierarchy | ✅ |
| Real product screenshots | ✅ (rendered from the real components with labelled demo data) |
| UTM capture | ✅ |
| Metadata, OG, sitemap/robots | ✅ |
| Lighthouse (mobile) ≥85 perf / ≥95 a11y | 🟨 measured in Phase 7: a11y 100 on every page; perf `/` 72, `/for/marketing-agencies` 76, `/pricing` 81, `/start` 85 |

## Phase 3 — Onboarding & interactive preview

| Task | Status |
|---|---|
| Public builder `/start` (5 screens, autosave) | ✅ |
| Draft continuity through signup (email + Google) | ✅ (`/start/continue` + `POST /api/funnel/apply-draft`; Google accounts accept terms once there) |
| Preview screen `/start/preview` (labelled illustration) | ✅ |
| Consolidate onboarding flows + middleware | ✅ |
| Optional free real preview after signup | ✅ (builder opens in PREVIEW mode when the account has no credits and trial previews left; runs only when the user starts it) |

## Phase 4 — Registration, pricing, credits & payment

| Task | Status |
|---|---|
| Signup shows draft summary; consent at signup | ✅ (one consent box gates email and Google; Google consent carried by `gw_terms` cookie) |
| Package recommendation service + tests | ✅ used in preview, pricing (draft size or `?count=`), builder shortfall, credits page |
| Pricing page rewrite | ✅ |
| In-context insufficient-balance flow with return-to-campaign | ✅ |
| Order/payment page UX | ✅ |
| Post-approval return path + notification | ✅ |
| Credits/payment microcopy | ✅ |

## Phase 5 — Dashboard, empty states & retention

| Task | Status |
|---|---|
| State-driven dashboard home (5 states) | ✅ (+ resume-after-payment and running) |
| Repeat-campaign suggestions | ✅ |
| Results page guidance + real stage progress | ✅ |
| Empty/loading/error states | ✅ |
| Contextual upgrade prompts | ✅ (insufficient balance, AI allowance via builder shortfall, research quota 0, finished free preview) |

## Phase 6 — Analytics & conversion tracking

| Task | Status |
|---|---|
| `AnalyticsEvent` model + `/api/events` + client tracker | ✅ |
| 15 funnel events wired | ✅ (8 browser, 7 server) |
| UTM attribution on user + orders | ✅ |
| Consent banner | ✅ |
| Meta Pixel + CAPI (Purchase on approval, dedup) | ✅ built; OFF until `META_PIXEL_ID` / `META_CAPI_TOKEN` are set |
| A/B framework + Exp. A, B | ✅ |
| Admin funnel report | ✅ (`/admin/funnel`) |

## Phase 7 — QA & optimisation

| Task | Status |
|---|---|
| E2E: §19 marketing-agency journey | ✅ `tests/e2e/journey.spec.ts` passes on the isolated stack (`npm run e2e:build` → `E2E_MODE=start npm run e2e:env` → `npm run test:journey`); no hosted staging exists |
| Responsive / RTL / accessibility pass | ✅ `tests/e2e/a11y.spec.ts` 17/17 (axe WCAG 2.1 AA 0 serious/critical, 320–1440, keyboard, labels) |
| Copy QA vs glossary & claims checklist | ✅ `tests/unit/copy-qa.test.ts` 10/10 over all customer-facing source |
| Performance pass | 🟨 done; Lighthouse mobile perf 72–85 (≥85 only on `/start`), a11y 100 |
| Full test suite, typecheck, lint | ✅ unit 222/222 · integration 70/70 (10 files) · E2E 45/45 + journey · typecheck 0 · lint 0 |
| Final report (§20) | ✅ `GOWASEL_FINAL_REPORT.md` |

## Log

- 2026-10-22 — Audit completed; `IMPLEMENTATION_PLAN.md` and `PROGRESS.md` created.
- 2026-10-22 — Plan approved; decisions D1–D8 recorded. Phase 1 started.
- 2026-10-22 — Phase 1 done: `GOWASEL_CONVERSION_TRANSFORMATION.md` (12 sections + glossary, microcopy map, honest-claims checklist); copy deck `content/copy/` (glossary/POLICY, home + A/B variants, 6 industries, onboarding, preview, pricing, payment, dashboard, empty states, errors, FAQ); `tests/unit/copy.test.ts` (12 tests: banned claims, taxonomy-valid examples, error coverage) ✅; pub/api typecheck 0 errors; lint clean.
- 2026-10-22 — Phase 2 done. Homepage rebuilt from `content/copy` in spec order (hero → problem/workflow → mini builder → difference → before/after → industries → how → product proof → pricing → FAQ → final CTA), sections in `components/public/home/*`; `/for/[industry]` for the 4 landing audiences (others 404); header/footer IA (one primary CTA «جهّز أول حملة» → `/#try`, individuals in footer only); `/for-business` → 308 to `/` (next.config + page fallback); UTM first/last-touch cookie `gw_attr` (`lib/public/utm.ts`, captured in PublicShell); draft hand-off contract `lib/client/campaign-draft.ts` + `offer` prefill in the builder; labelled illustration generator `lib/public/illustration.ts`; product proof uses the real ResultsTable + read-only InsightSections; `app/opengraph-image.png`, `public/landing/product-campaign.png` (old laptop screenshot removed); metadataBase, sitemap.xml, robots.txt. Tests: unit 151/151 (new `tests/unit/marketing.test.ts` ×10), new `tests/e2e/marketing.spec.ts` 15/15 against the dev server (no horizontal scroll at 320/375/1440, hero+CTA above fold at 375/1440, labels present, landing preselect, UTM cookie, mini builder makes zero provider/AI calls and hands off with answers + draft); typecheck pub/dash/api/admin 0 errors; lint clean.
- Phase 2 notes: hero/CTA A/B text is wired as props (control "A" shown) — assignment comes in Phase 6. Until Phase 3 ships `/start`, the mini-builder hands off via signup → existing onboarding → prefilled builder. Homepage pricing reads production packages (currently the old 149/399/899 seeds until `db:seed`/admin edits). The `/for-business` 308 from next.config needs a dev-server restart; the page-level redirect works meanwhile.
- 2026-10-22 — Phase 3 done. **Public builder** `/start` (`components/funnel/start-flow.tsx`, `funnel-shell.tsx`): 5 screens, one question each («إنت بتبيع إيه؟» → offer → target → area → summary «تمام، دي الحملة اللي هنجهزهالك» → «شوف شكل النتايج»), progress bar + «خطوة n من 5», back, exit, edit-from-summary, optional business name; autosaves every change (incl. current screen) to the v1 draft (`lib/client/campaign-draft.ts` gained seller/businessName/count/step, `gw_draft` flag cookie, `postSignupPath`); seeds from `?industry=`, `?q=`/`offer`, `category`/`keywords`, `gov`/`city` (validated server-side) and from the mini builder draft; no API calls except `/api/me`/`/api/packages`. **Preview** `/start/preview` (`preview-view.tsx`, noindex): summary, 4 labelled sample rows from `server/campaigns/preview-templates.ts` (real place names, varied contact availability, no names/counts/phones), labelled AI relevance/opportunity/opener/evidence, plain vs AI comparison, campaign-size picker saved to the draft + package fit via `server/campaigns/recommend.ts` on the live catalog (AI wording only when the catalog sells AI allowances), honesty lines, CTA «كمّل حملتك وشوف النتايج» → `/auth/signup?callbackUrl=/start/continue` (signed-in → `/start/continue`). **Continuity**: `/start/continue` (`continue-view.tsx`) posts the draft to `POST /api/funnel/apply-draft` (`server/campaigns/apply-draft.ts`: taxonomy validation, completes onboarding as BUSINESS + audit, creates or reuses the profile, picks PREVIEW mode when 0 credits and trial left, returns the builder URL with `step=how&from=start&profile=…`), refreshes the JWT, clears the draft and opens the builder at «عايز كام شركة، وإزاي؟» with a «حملتك جاهزة» header (+ free-preview explanation). **Consolidation**: sign-up (email + Google) → `postSignupPath` (/start/continue with a draft, else /start; /onboarding kept for individuals); middleware + `requireOnboardingCompleted` send un-onboarded users to /start/continue or /start; journey picker's business card → /start; `/dashboard/onboarding` → `/dashboard/profile?new=1` (profile form only); dashboard checklist + empty profile state → /start; `/for-individuals` CTAs → signup with callback /onboarding. Shared `lib/ui/category-icons.ts`. Tests: unit 165/165 (new `tests/unit/funnel.test.ts` ×14: draft serialization/migration/sanitizing, completeness, post-signup routing, prefill startStep, preview templates, package recommendation); integration `tests/integration/funnel.test.ts` 4/4 (real signup route → apply-draft → onboarding + profile + prefilled builder URL, idempotent re-apply, Google consent, keyword/city/paid mode, taxonomy rejection); E2E `tests/e2e/funnel.spec.ts` 4/4 + `marketing.spec.ts` 15/15 against the dev server (public pages only); typecheck pub/dash/api/admin 0 errors; lint clean.
- Phase 3 notes: production packages are still the old seeds with `aiInsights: 0`, so the preview's package line currently speaks about data only — it switches to "تحليل ورسالة" automatically once packages carry AI allowances (Phase 4 / admin). The authenticated half (signup → continue → builder) was verified by the integration test, not in a browser, because the dev server uses the production database. `CLAUDE.md` does not exist in the repo.
- 2026-10-22 — Phase 4 done. **Signup continuity**: sign-up shows the saved campaign («بعد ما تعمل حسابك هنكمّل حملة: مطاعم في الجيزة», offer, edit link — `components/auth/draft-summary.tsx`, also on sign-in when continuing a funnel); one terms checkbox above both options gates email AND Google; Google consent travels in the short-lived `gw_terms` cookie honoured by `/api/funnel/apply-draft` and `/onboarding` (consent screen stays as fallback); copy in `content/copy/auth.ts`. **Recommendation** (`server/campaigns/recommend.ts`) wired into pricing, preview, builder and credits page. **Pricing** `/pricing` rewritten in the new design: live packages via shared `components/public/pricing/package-cards.tsx` (also the home/landing section) with goal line, total price, included quantities (companies = credits ÷ creditsPerRecord, AI, research, export), one-time, «مناسبة لحملتك» only when a package covers the visitor's draft size or `?count=`; the unsupported «الأكثر اختيارًا»/«الأوفر» badges removed; what-you-buy units (AI/research shown only if the catalog sells them), consumption rules table, failure policy, Vodafone Cash steps + why review is manual (no approval time), pricing/payment FAQ, CTA → `/start` for visitors, `/dashboard/credits?package=…` when signed in. **Insufficient balance in context**: builder review step shows `ShortfallPanel` — exact shortfall from the live estimate (credits/AI/research), cheapest covering package with price, one-click checkout that stores the campaign, link to all packages with the context, «قلّل العدد»; step 3 warns early. **Return to campaign**: `server/campaigns/resume.ts` (pure: `resumeUrl`, `sanitizeReturnTo` — builder paths only, `readReturnTo`, `shortfall`); checkout accepts optional `returnTo` and stores it in `itemSnapshot` (no schema change; a reused open order is re-pointed); `parseCampaignPrefill` gained `step=review`, `from=order`, `research`, `name` so the builder reopens at review with everything filled. **Post-approval**: approval notification (outside the unchanged transaction) titled «باقتك اتفعلت — كمّل حملة …» linking to the saved builder URL (else the order page); `server/payments/next-step.ts` (read-only) exposes `openOrder` + `resume` on `/api/wallet`; `ResumeBanner` on dashboard + credits page until a paid campaign is started. **Order page**: «فاضل خطوة وتبدأ حملتك», campaign line, PAYMENT steps/status copy, copy buttons, quantities, no approval time, approved → «كمّل حملتك: …», expired → re-buy with the same campaign. **Sidebar**: open-order status chip (and dot when collapsed) always one click from the order. **Credits page**: «رصيدك والباقات», glossary units, what the current balance enables, campaign context + recommended package from the builder, checkout carries returnTo, orders show their campaign. **Microcopy**: `errorMessage` uses the copy deck for INSUFFICIENT_CREDITS/TRIAL_EXHAUSTED/CHECKOUT_DISABLED/ORDER_EXPIRED/EXPORT_NOT_ALLOWED/INTERNAL; job notices sourced from `ERRORS`; ledger labels reworded. Payment state machine, approval and ledger untouched. Tests: unit 172/172 (new `tests/unit/payments-ux.test.ts` ×7: resume round-trip, return-target sanitising, shortfall, plan examples 50+AI→Starter / 150+10 research→Growth, honest copy); integration 19/19 — existing `payments.test.ts` 11/11 unchanged + new `payment-return.test.ts` 3/3 (returnTo stored/sanitised/re-pointed, proof ≠ confirmation, approval notification links back to a builder URL that parses to review with all answers, resume prompt clears after a paid campaign, plain orders link to the order page) + `funnel.test.ts` 5/5 (new gw_terms case); E2E `tests/e2e/pricing.spec.ts` 5/5 + funnel 4/4 + marketing 15/15 against the dev server (public pages only); typecheck pub/dash/api/admin 0 errors; lint clean.
- Phase 4 notes: the signed-in screens (builder shortfall, credits, order page, sidebar chip, dashboard banner) were verified by typecheck + integration tests of their APIs, not in a browser, because the dev server uses the production database. Production packages still have `aiInsights: 0`, so pricing currently shows data-only wording; it switches automatically once the admin adds AI allowances.
- 2026-10-22 — Phase 5 done. **State-driven home** (`/dashboard`): `server/dashboard/state.ts` (pure) picks ONE next step from real data — resume (approved order bought from a campaign) → pending payment (awaiting transfer / under review / needs info, link to the order) → running campaign (real stage: queued / collecting + de-dup / AI) → completed campaign (last 14 days: delivered, with phone, AI openers ready, saved; open results, export, next action) → insufficient (exact need of the customer's last campaign vs balance, cheapest covering package, credits link that carries the campaign back) → credits ready (what the balance covers + prompt) → new user (free preview mentioned when left). Rendered by `components/dashboard-app/next-step.tsx` in the hero; KPIs hidden for brand-new accounts; checklist's «اشحن رصيد» replaced by «صدّر أول ملف»; balance card links to «رصيدك والباقات» (no upsell). Data from `server/dashboard/summary.ts` via `/api/dashboard/summary` (`state`, `repeat`). **Repeat suggestions** (`server/dashboard/repeat.ts`, pure): from the customer's own campaigns only — same offer/target in a nearby governorate they haven't tried (`NEARBY` map) and same area with another target type from THEIR profile; never a combination already run; max 3; each a prefilled builder link; honesty line. **Results page**: real stage chips (`CampaignStages`) + counts in companies (incl. duplicates removed), first-visit tips (opener / statuses / export — dismissible), finished free preview → «كمّل الحملة كاملة» (builder if the balance covers it, else credits with the shortfall and return-to-campaign); glossary wording (حملة/شركة instead of جدول/صف) on results, campaign details sheet, campaigns list, saved prospects, lists, export toasts. **Empty states** from `EMPTY` copy (campaigns, results, filtered, collecting, prospects, activity). **Upgrade prompts only at decision points**: dashboard `insufficient` state, builder shortfall (Phase 4, covers AI allowance), research quota 0 in the builder's AI step (names the cheapest package with deep research), finished free preview. **Notifications**: campaign-finished copy «حملتك جاهزة / المعاينة المجانية جاهزة» linking to `/dashboard/results/…` (settlement untouched). Job API exposes `businessProfileId` (for "same campaign" links); `builderLink()` added to `server/campaigns/resume.ts`. Tests: unit 197/197 (new `tests/unit/dashboard.test.ts` ×14 — all states with fixtures, real stages, repeat rules, upsell only in insufficient, empty states; new component test `tests/unit/next-step.test.tsx` ×11 rendering every state's primary action; unit config now includes `*.test.tsx`); integration: new `dashboard.test.ts` 3/3 (real campaigns via mock provider → completed stats, repeat links, profile-based target, insufficient + covering package, open order precedence) + `search.test.ts` 19/19 + `payment-return.test.ts` 3/3; typecheck pub/dash/api/admin 0 errors; lint clean.
- Phase 5 notes: every changed screen is behind login, so it was verified by typecheck, unit/component tests and integration tests — not in a browser (the dev server uses the production database). No public page changed in this phase, so the Phase 2–4 E2E specs were not re-run.
- 2026-10-22 — Phase 6 done. **Schema (additive only)**: `AnalyticsEvent` (name, unique `dedupeKey`, source client/server, anonymousId, userId, sessionId, path, props, utm, variants), `AdSpend` (manual ad spend), optional `User.attribution` and `PaymentOrder.attribution` JSON; Prisma client regenerated (no `db push` run against production). **Pipeline**: `server/analytics/events.ts` (15 spec events; 8 browser-allowed, 7 server-only; prop allow-list + PII filter for emails/phones/long strings; consent cookie `gw_consent`; first-touch utm), `server/analytics/ingest.ts` (exactly-once via `dedupeKey`, identity stitching anonymous→user, request context = attribution + consent + Meta browser ids only with marketing consent), `POST /api/events` (rate-limited, schema-validated, refuses without analytics consent, browser events only), `lib/client/track.ts` (sendBeacon, once-per-action keys, anonymous id only while analytics is allowed). **Events**: landing_page_view (marketing pages, once per path/session), primary_cta_click (`data-cta` on hero/header/menu/how-it-works/final/footer CTAs), onboarding_started / onboarding_step_completed / campaign_configured (/start + mini builder), preview_viewed, package_viewed / package_selected (pricing, home, credits, builder shortfall) — browser; registration_completed (email route + Google first sign-in, saves attribution, stitches history), payment_started (new order only, attribution + consent snapshot on the order), payment_proof_submitted (per submission — never a purchase), payment_approved + repeat_purchase_completed (written INSIDE the approval transaction), first_campaign_completed (first paid campaign with deliveries), first_export_completed (first non-empty export) — server. **Consent** banner (`components/analytics/analytics-root.tsx`): accept all / essential only / customise (analytics, marketing), footer «إعدادات الكوكيز» reopens it; it pads the page so it never covers the funnel's buttons. **Meta** (`server/analytics/meta.ts`): Pixel base code injected only after marketing consent and only when `META_PIXEL_ID` is set; Lead on campaign_configured, InitiateCheckout on new order (event id `checkout_<order>`), Purchase on the approved order page (event id `purchase_<order>`); CAPI Purchase server-side after admin approval only, same event id, SHA-256 email only, only when the order's consent snapshot allows marketing. Env vars added empty to `.env` / `.env.example` (META_PIXEL_ID, META_CAPI_TOKEN, META_TEST_EVENT_CODE). **A/B** (`lib/experiments.ts`): cookie `gw_exp` assigned by the middleware on /, /for/*, /start, /pricing (set on the request so the first render uses it; protected routes keep the auth gate); homepage renders Exp. A (hero) + B (CTA), landing pages Exp. B only (keep ad-matched headline); variants stored on every event. **Admin funnel** `/admin/funnel` (+ `/api/admin/funnel`, `/api/admin/funnel/spend`): date range, source and A/B-arm filters; step actors, conversion from previous step, drop-off; spec KPI ratios; revenue from approved payments only, approved customers, revenue per customer, repeat rate, ad spend and cost per approved customer; breakdown by first-touch source and by experiment arm with a «عينة صغيرة» flag under 30 approved customers; ad-spend entry/delete (audited). Tests: unit 211/211 (new `tests/unit/analytics.test.ts` ×14: vocabulary, PII sanitizer, consent, utm, A/B assignment, tracker consent-gating/once/pixel, Meta payload hashing + consent/config gating, query parsing); integration: new `analytics.test.ts` 5/5 (no consent → nothing stored; client-only events sanitized; signup attribution + registration once + stitching; payment_started once, proof ≠ purchase, payment_approved + Meta Purchase exactly once with hashed email, no Meta call without marketing consent, repeat purchase; first campaign/export once; report reconciles with raw counts, KPIs, revenue, repeat rate, cost per customer, source/variant filters) + regression 50/50 (payments, payment-return, funnel, dashboard, access/exports, search); E2E: new `tests/e2e/analytics.spec.ts` 4/4 (/api/events intercepted in the browser so nothing reaches the database) + funnel 4/4 + marketing 15/15 + pricing 5/5; typecheck pub/dash/api/admin 0 errors; lint clean.
- Phase 6 notes / owner actions: (1) Meta tracking is OFF until you set META_PIXEL_ID and META_CAPI_TOKEN. (2) New collections are created on first write; to add the new indexes (incl. the unique `dedupeKey`) run `npx prisma db push` yourself against the production database — not run here. (3) First-party browser events only exist for visitors who accept analytics; server events (registration, payments, first campaign/export) are always recorded (no PII), so step counts before signup are a consenting subset. (4) Drive C: reached 0 bytes free during this phase (a VS Code update download and other files outside this project); nothing was deleted.
- 2026-10-22 — Phase 6 follow-up (owner request). **Production packages**: with the owner's explicit approval, AI allowances were added to the 4 live packages — AI analyses = credits, deep research = 10% of credits; prices and credits unchanged (starter-100: 100 AI / 10 research · growth-400: 400 / 40 · pro-1000: 1000 / 100 · scale-3000: 3000 / 300). Only these two fields were written, packages that already had allowances would have been skipped, and each change has an audit entry (`PACKAGE_UPDATED`, source `conversion-phase-6`). **Honesty gate**: AI is currently OFF in production (no `ai` admin config row, so the default `enabled: false` applies; the local `.env` has no `OPENAI_API_KEY`). So `/api/packages` now returns `aiAvailable`, and public pages (home, landing, `/pricing`, `/start/preview`) mention AI analyses and deep research only when the packages include them AND AI can run; while it is off they show data-only wording. The credits page says plainly that the analyses are added to the balance, don't expire, and work once AI is turned on. Tests: unit 211/211; E2E pricing 5/5, funnel 4/4, analytics 4/4 (pricing spec updated to use `aiAvailable`); typecheck pub/dash/api 0 errors; lint clean.
- Owner action to light up AI: set `OPENAI_API_KEY` on the production server and enable AI (and deep research) in `/admin/ai`. The public pages then switch to the "فكرة بيع + رسالة بداية" wording automatically.
- 2026-10-22 — Phase 7 done.
  - **Isolated E2E stack** (`scripts/e2e-env.ts`, `scripts/e2e-build.mjs`, scripts `e2e:build` / `e2e:env` / `test:journey`):
    - an in-memory Mongo replica set that refuses non-local URLs;
    - seeded catalog, admin, Vodafone Cash and AI demo-mock config, the demo provider and the real worker;
    - `next dev` (`.next-e2e-dev`) or the production build (`.next-e2e`, run as `NODE_ENV=test` so the non-production demo-charge guard applies);
    - `tsconfig.json` restored after Next rewrites it.
    - It never uses `.env`'s DATABASE_URL.
  - **§19 journey** (`tests/e2e/journey.spec.ts`, one browser test, 15 stages + admin approval + funnel report, ~1.6 min): passed 3 times.
  - **Bugs it found, all fixed:**
    1. `continue-view` applied the draft before the session loaded, so the token stayed un-onboarded and the customer bounced to `/start`.
    2. Results stopped polling when AI finished, before the final insights arrived, so openers were missing until a reload; the open sheet now uses the live row.
    3. `server/ratelimit.ts` falsely returned 429 to concurrent first requests, dropping funnel events (new `tests/integration/ratelimit.test.ts`).
    4. Staging dashboard and usage ignored demo campaigns that had been charged; now one switch, `demoCampaignsArePaid()`, never on in production (unit-tested).
  - **A11y / responsive:** `tests/e2e/a11y.spec.ts` covers 7 funnel pages plus the consent banner; contrast fixes on the auth footer, site footer and helper texts; summary `dl` → `ul`.
  - **Copy QA:** `tests/unit/copy-qa.test.ts` now also flags a standalone «صف» and «التصنيف». Fixed: pager/list counts «شركة», «نوع النشاط» column and chip, coverage notice, validation message, product-proof and preview titles. Export headers are kept.
  - **Performance:**
    - LCP heading without the blur animation; below-the-fold sections get `content-visibility: auto`.
    - Lighthouse mobile perf: `/` 59→72 (TBT 1120→440 ms), landing 65→76, `/pricing` 77→81, `/start` 85.
    - a11y / best practices / SEO: 100 / 96 / 100.
  - **Mini builder** now goes straight to `/start/preview`.
  - **Results:** unit 222/222; integration 70/70 (10 files); E2E marketing 15, funnel 4, pricing 5, analytics 4, a11y 17 (45/45) + journey; typecheck pub/dash/api/admin 0 errors; lint 0.
- Phase 7 notes:
  - No hosted staging exists, so "staging" means the isolated local stack.
  - `next dev` ran out of memory on this machine (drive C: full, so the pagefile can't grow), which is why the journey uses the production build.
  - Mobile perf is below 85 on `/`, landing and pricing; the next steps are critical-CSS inlining and lazy hydration of the product-proof table.
  - `CLAUDE.md` does not exist.
