# جوميكسو — Conversion Transformation: Final Report

Spec: `docs/GOWASEL_CONVERSION_MASTER_SPEC.md` (§20) · Plan: `IMPLEMENTATION_PLAN.md` · Log: `PROGRESS.md` · Strategy: `GOWASEL_CONVERSION_TRANSFORMATION.md`
Date: 2026-10-22 · Goal metric: **approved paid customers** (not sign-ups).

---

## 1. Before / after funnel

### Before

```
Ad → / («ابدأ مجانًا») → /auth/signup → /onboarding (journey picker)
   → /dashboard/campaigns/new (asks "what do you sell / who / where" again)
   → estimate (login only) → /dashboard/credits (packages not tied to the campaign)
   → /dashboard/billing/[id] → transfer + screenshot → admin approval
   → user lands on a generic dashboard and must rebuild the campaign
```

Main problems: no value before an account, the same questions asked up to 3 times, the campaign was lost during payment, packages weren't matched to need, no ad message match, UTMs dropped, empty dashboard for new users, no funnel measurement.

### After

```
Meta ad (utm_*) → /for/[industry] or /           first-touch + last-touch UTM cookie
      → mini builder (3 fields) or /start         5 one-question screens, no login, draft saved in the browser
      → /start/preview                            labelled example for THIS campaign + plain vs AI comparison
                                                  + campaign size → package that covers it
      → /auth/signup                              shows «بعد ما تعمل حسابك هنكمّل حملة: …»; consent once
      → /start/continue                           draft applied: onboarding done + business profile created
      → /dashboard/campaigns/new                  opens at «عايز كام شركة، وإزاي؟» — no repeated questions
           ├ free preview left → masked real results
           ├ balance covers it → start
           └ short → exact shortfall + cheapest covering package → order carries the campaign (returnTo)
      → /dashboard/billing/[id]                   «فاضل خطوة وتبدأ حملتك» → Vodafone Cash steps → proof
      → status everywhere (dashboard, sidebar chip) → admin approval (logic unchanged)
      → notification + dashboard «باقتك اتفعلت — كمّل حملة …» → builder reopens at review, prefilled
      → results: real stages, openers, statuses, how-to tips → export
      → dashboard: «حملة … جاهزة» + repeat suggestions from the customer's own campaigns
```

Every hand-off was verified end to end by the browser test in §6.1.

---

## 2. Redesigned pages

| Area | Route / component | What changed |
|---|---|---|
| Homepage | `/` (`components/public/home/*`) | 11 sections in spec order; one primary CTA; no-login mini builder; real product proof (real `ResultsTable`, labelled); live packages; FAQ; A/B variants for hero (Exp. A) and CTA (Exp. B) |
| Ad landing pages | `/for/marketing-agencies`, `/for/cctv-security`, `/for/software-companies`, `/for/b2b-suppliers` | Message-matched headline per audience, preselected builder, industry examples |
| Public builder | `/start` | New: 5 screens, one question each, progress, back/edit, autosave draft |
| Preview | `/start/preview` | New: labelled sample rows for the visitor's campaign, AI vs data-only comparison, size picker → package fit |
| Funnel continuity | `/start/continue` | New: applies the draft after signup/sign-in (email + Google) |
| Sign-up / sign-in | `/auth/signup`, `/auth/signin` | Drafted campaign shown; one terms checkbox for email and Google |
| Pricing | `/pricing` | Rewritten: goal per package, totals, included quantities, «مناسبة لحملتك» only when it really covers the draft, how credits work, failure policy, Vodafone Cash steps, FAQ |
| Builder | `/dashboard/campaigns/new` | Starts at the next unanswered step; «حملتك جاهزة» header; in-context `ShortfallPanel`; resumes from an order |
| Credits | `/dashboard/credits` | «رصيدك والباقات»: what the balance covers, recommended package for the current campaign, campaign shown on orders |
| Order / payment | `/dashboard/billing/[id]` | Step-by-step Vodafone Cash, copy buttons, honest status copy (no approval-time promise), approved → back to the campaign |
| Dashboard home | `/dashboard` | State-driven single next step (new / pending payment / running / completed / insufficient / ready / resume) + repeat suggestions |
| Results | `/dashboard/results/[id]` | Real stage chips, first-visit tips, free preview → «كمّل الحملة كاملة» |
| Empty states | campaigns, results, prospects, lists, activity | From the `EMPTY` copy deck |
| Consent | banner + «إعدادات الكوكيز» in the footer | New |
| Admin | `/admin/funnel` | New: funnel steps, KPIs, revenue from approved payments, sources, A/B arms, ad spend |
| Individuals | `/for-individuals` | Footer only (D4); `/for-business` → 308 to `/` |

---

## 3. Final sitemap

```
Public (in sitemap.xml)
/                               Homepage
/for/[industry]                 marketing-agencies · cctv-security · software-companies · b2b-suppliers
/pricing
/for-individuals                footer only
/contact · /privacy · /terms · /acceptable-use

Public funnel (noindex)
/start                          Public campaign builder
/start/preview                  Labelled preview
/start/continue                 Applies the draft after auth
/auth/signup · /auth/signin

Customer app
/dashboard                      State-driven home
/dashboard/campaigns/new        Builder
/dashboard/results/[id]         Results
/dashboard/jobs · /dashboard/prospects · /dashboard/lists
/dashboard/credits              Balance + packages
/dashboard/billing/[orderId]    Payment
/dashboard/profile · /dashboard/settings

Admin
/admin/funnel (new) · /admin/payments/[id] · /admin/ai · … (unchanged)

Retired / redirected
/for-business → /   ·   /onboarding → pass-through for legacy and individual accounts   ·   /dashboard/onboarding → /dashboard/profile?new=1
```

---

## 4. Copywriting changes

- **One copy deck** (`content/copy/*.ts`, typed): glossary, home + A/B variants, 6 industries, onboarding, preview, pricing, payment, dashboard, empty states, errors, FAQ, auth. Pages read from it, so wording stays consistent.
- **Glossary enforced:** «حملة» (not جدول/طلب), «شركة» (not ليد/صف/سجل), «نوع النشاط» (not التصنيف), «فكرة البيع» (not فرصة مؤكدة), «رسالة البداية» (not رسالة تلقائية), and «كريدت» only next to a number.
- **One primary CTA** across marketing (header «جهّز أول حملة»; hero/final CTA text is Exp. B) → builder. The funnel CTAs name the next step: «شوف شكل النتايج», «كمّل حملتك وشوف النتايج», «اعمل الحساب وكمّل», «اشتري الباقة وكمّل», «كمّل حملتك».
- **Honest claims:**
  - No guarantees, no "knows who wants to buy", no automatic sending, no delivery or approval-time promises.
  - No testimonials, logos, ratings or usage numbers, no fake urgency or discounts.
  - Every illustration is labelled «مثال توضيحي».
  - AI wording appears only when the packages include AI **and** AI is switched on.
- **Microcopy:**
  - Error codes mapped to the `ERRORS` deck.
  - Payment statuses and steps are taken from `PAYMENT`.
  - Job notices, ledger labels, export toasts and empty states were rewritten.
- **Phase 7 fixes** found by the automated copy check:
  - «دوّر في الشركات» (table search).
  - «نتايج الحملة — بنفس شكل حسابك» (product proof).
  - «شكل نتايج الحملة» (preview).
  - «هتلاقي إيه في النتايج؟» (individuals page).
  - In the app: the pager, list counts and toasts «… صف» became «… شركة»; the «التصنيف» column/chip became «نوع النشاط»; the "insufficient coverage" campaign notice and the unknown-type validation message now say «نوع النشاط».
  - The copy check now also flags a standalone «صف» and any «التصنيف».

---

## 5. Analytics events

The events are first-party and stored in `AnalyticsEvent`. The `dedupeKey` makes each event exactly-once. Browser events are sent only with analytics consent; server events are always recorded and carry no PII.

| # | Event | Source | Fired when |
|---|---|---|---|
| 1 | `landing_page_view` | browser | marketing page view (once per path/session) |
| 2 | `primary_cta_click` | browser | any `data-cta` CTA |
| 3 | `onboarding_started` | browser | first answer in `/start` or mini builder |
| 4 | `onboarding_step_completed` | browser | each builder screen |
| 5 | `campaign_configured` | browser | draft complete (Meta `Lead`) |
| 6 | `preview_viewed` | browser | `/start/preview` |
| 7 | `package_viewed` | browser | packages shown (pricing, home, credits, shortfall) |
| 8 | `package_selected` | browser | package chosen |
| 9 | `registration_completed` | server | email signup / first Google sign-in; saves attribution, stitches anonymous history |
| 10 | `payment_started` | server | new order (Meta `InitiateCheckout`) |
| 11 | `payment_proof_submitted` | server | each proof upload — never counted as a purchase |
| 12 | `payment_approved` | server | inside the admin approval transaction (Meta `Purchase` via Pixel + CAPI, same event id) |
| 13 | `repeat_purchase_completed` | server | approval of a customer's 2nd+ order |
| 14 | `first_campaign_completed` | server | first paid campaign with deliveries |
| 15 | `first_export_completed` | server | first non-empty export |

The admin report at `/admin/funnel` shows:
- step actors, step conversion and drop-off;
- spec KPIs, and revenue from approved payments only;
- revenue per customer, repeat rate, ad spend and cost per approved customer;
- breakdowns by source and by A/B arm, flagged «عينة صغيرة» below 30 approved customers.

---

## 6. Tests performed

### 6.1 Spec §19 acceptance journey — browser, end to end

`tests/e2e/journey.spec.ts` runs on an **isolated local stack** (`npm run e2e:env`):
- an in-memory MongoDB replica set and a seeded catalog;
- demo data provider, mock AI, and the real worker;
- the production build (`next start`, run with `NODE_ENV=test` so the non-production demo-charge guard applies).

It never touches the production database. One Playwright test covers the 15 stages:

| §19 stage | Verified in the browser |
|---|---|
| 1–2 value + relevance | `/for/marketing-agencies?utm_source=facebook…` → agency headline; consent; UTM cookie stored |
| 3–4 configure, restaurants in Giza | landing mini builder → «مطاعم في الجيزة» → `/start/preview` |
| 5–6 preview, data vs AI | labelled sample, «الفرق بين «بيانات فقط» و«AI Prospecting»», size 25 → package line |
| 7 register without losing progress | signup shows the drafted campaign → builder opens at «عايز كام شركة، وإزاي؟», never «إنت بتبيع إيه؟» again |
| 8–9 recommended package, know what you buy | AI Prospecting × 25 → exact shortfall «ناقصك للحملة دي» + Starter → order page with campaign line, number, price ٢٩٩ |
| 10 payment | proof upload → «وصلنا طلب تأكيد الدفع» |
| 11 track approval | dashboard «بنراجع تحويلك» |
| (admin) | real approval form: checks, amount, confirmation |
| 12 access campaign | dashboard «باقتك اتفعلت — كمّل حملة مطاعم في الجيزة» → builder `from=order` prefilled → start |
| 13–14 results + how to use | results, tips «إزاي تستفيد من النتايج», company sheet with opener, CSV export downloaded |
| 15 reason to return | dashboard «حملة مطاعم في الجيزة جاهزة» + «جرّبت مطاعم في الجيزة؟ ممكن تبدأ حملة لنفس الخدمة في القاهرة.» |
| funnel data | `/api/admin/funnel` gains every step; revenue +299 EGP and +1 approved customer (measured against a baseline, so the stack can be reused) |

**Result: passed**, 3 runs: fresh stack, reused stack, and a rerun after a Chromium out-of-memory crash. Each run takes about 1.6 min.

**Bugs found and fixed by the journey:**

1. **Signup bounced back to `/start`.** `components/funnel/continue-view.tsx` applied the draft while the session was still loading. NextAuth v4 ignores `update()` in that state, so the token kept `hasCompletedOnboarding=false` and the middleware sent the new customer back to `/start`. The draft is now applied once the session is authenticated, and the token refresh is confirmed.
2. **Openers missing until a reload.** Results stopped polling as soon as the AI phase ended, and the last fetch could predate the final insights. The customer saw companies without their opener until they reloaded. `app/dashboard/results/[id]/page.tsx` now refetches once when collection or AI finishes, and an open company sheet shows the latest copy of that company.
3. **Rate limiter refused concurrent first requests.** `server/ratelimit.ts` sent a false 429 when requests arrived together while the window's bucket was being created. In practice this dropped funnel events (for example `preview_viewed`) and could reject parallel calls on any rate-limited route. It now denies only when the bucket is really full; the new `tests/integration/ratelimit.test.ts` fails on the old code and passes on the new.
4. **Staging dashboard ignored demo campaigns.** In staging, demo-provider campaigns were charged like paid ones, but the dashboard state, repeat suggestions and usage chart ignored them. One switch, `demoCampaignsArePaid()` in `server/env.ts` (`DEMO_PROVIDER_CHARGES_CREDITS=true`, never in production), now drives both. Production behaviour is unchanged, and this is unit-tested.

### 6.2 Other suites

| Suite | Result |
|---|---|
| Unit (Vitest) | 222/222 (15 files) |
| Integration (Vitest + in-memory Mongo, incl. new `ratelimit.test.ts`) | 70/70 (10 files) |
| E2E marketing 15 · funnel 4 · pricing 5 · analytics 4 (isolated production-build stack) | 28/28 |
| Accessibility + responsive (`tests/e2e/a11y.spec.ts`) | 17/17 |
| Copy QA (`tests/unit/copy-qa.test.ts`, glossary + honest claims over all customer-facing source; included in the unit count) | 10/10 |
| Typecheck (pub / dash / api / admin, includes `tests/` and `scripts/`) | 0 errors |
| ESLint (all Phase 7 files) | 0 errors, 0 warnings |

**Accessibility (WCAG 2.1 AA):**
- axe-core reports 0 serious/critical violations on `/`, `/for/marketing-agencies`, `/start`, `/start/preview`, `/pricing`, `/auth/signup`, `/auth/signin` and the consent banner.
- RTL `dir`/`lang` are set, and there is no horizontal scroll at 320/375/768/1024/1440.
- Keyboard: the primary CTA is reachable with a visible focus ring, and `/start` can be completed by keyboard.
- Every input is labelled.
- Fixes made:
  - contrast on the auth footer, the site footer bottom row, «مش متاح», «(اختياري)» and «بنحفظ…»;
  - summary lists changed from an invalid `dl` structure to `ul`.

**Performance** — Lighthouse, mobile, local production build:

| Page | Perf before → after | A11y | Best practices | SEO |
|---|---|---|---|---|
| `/` | 59 → 72 (TBT 1120 → 440 ms) | 100 | 96 | 100 |
| `/for/marketing-agencies` | 65 → 76 | 100 | 96 | 100 |
| `/start` | 86 → 85 | 100 | 96 | 100 |
| `/pricing` | 77 → 81 (CLS 0) | 100 | 96 | 100 |

Changes made:
- the hero `h1` paints immediately (no `filter` blur animation on the LCP element);
- below-the-fold sections use `content-visibility: auto`.

First-load JS is 101 kB shared, 200 kB on `/`, and 146–164 kB on the funnel pages.

---

## 7. Outstanding limitations

1. **AI is off in production.** Packages now include AI analyses (= credits) and deep research (10%). Public pages show data-only wording until `OPENAI_API_KEY` is set and AI is enabled in `/admin/ai`; the wording then switches automatically.
2. **Meta Pixel / CAPI are off** until `META_PIXEL_ID` and `META_CAPI_TOKEN` are set.
3. **Indexes for the new collections** (`AnalyticsEvent`, `AdSpend`, unique `dedupeKey`) need `npx prisma db push` against production. This was not run here.
4. **Staging:** the §19 journey ran on an isolated local stack, not on a hosted staging environment (none exists). Run `npm run e2e:env` then `npm run test:journey` on any machine.
5. **Mobile performance is 72–85**, below the ≥85 target on `/` and the landing pages. The remaining costs are render-blocking CSS (about 0.9 s) and hydration of the interactive demo. Next steps: inline critical CSS, and lazy-hydrate the product-proof `ResultsTable` below the fold. The scores were measured on a heavily loaded dev machine, so expect better on the server.
6. **Pre-signup step counts are a consenting subset.** Browser events only exist for visitors who accept analytics.
7. **Demo campaigns never charge or count in production** (unchanged guard). The journey's shortfall, payment and repeat steps rely on the non-production switch `DEMO_PROVIDER_CHARGES_CREDITS=true`.
8. **The dev machine has very little free space** (drive C: about 0.1–0.25 GB; the pagefile can't grow). `next dev` ran out of memory during the journey, which is why it runs on the production build. Builds skip the Next.js type-check worker; the chunked `tsc` covers type safety instead.
9. **CSV/XLSX export headers still say «التصنيف».** This was left unchanged on purpose, because customers may have spreadsheets keyed to the column name. Rename it when convenient.

---

## 8. Recommended first A/B experiments

Both are already wired: the middleware assigns the `gw_exp` cookie, and every event stores the variant. Read results in `/admin/funnel` → «حسب التجربة».

| | Experiment A — hero positioning (`/` only) | Experiment B — primary CTA (`/` + landing pages) |
|---|---|---|
| Arms | A: problem → outcome («بدل ما تفضل تدور على عملاء… اعرف مين ممكن تبدأ معاهم البيع.») vs B: how it works («قولنا بتبيع إيه، وجوميكسو يساعدك تلاقي شركات تستهدفها وتبدأ معاها الكلام.») | A: «ابدأ دوّر على عملاء محتملين» vs B: «جهّز أول حملة ليك» |
| Primary metric | approved paid customers per landing visitor | approved paid customers per landing visitor |
| Guardrails | `campaign_configured` rate, `preview_viewed` | CTA click rate, `/start` completion |
| Decision rule | ≥30 approved customers per arm (the report flags smaller samples), run ≥2 full weeks to cover weekday cycles | same |

Next experiments, once A and B are decided:
- **C:** preview before vs after signup. Measure registration → approved payment.
- **D:** pricing presentation, goal-first vs quantity-first. Measure `package_selected` → `payment_approved`.
