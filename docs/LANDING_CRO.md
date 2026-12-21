# Landing page CRO pass — December 2026

Applies `Gomexo_Claude_Code_CRO_Master_Prompt.md` to the shared landing template (`/` and `/for/[industry]`) and to the wording of the shared pricing cards. Every claim on the page was checked against the code. Nothing was invented: no testimonials, counts, accuracy rates or new offers.

## What the product actually does (checked in code)

| Topic | Fact | Source |
| --- | --- | --- |
| Journey | `/start` is 2 screens with no signup. Then a free plan reveal (`/start/plan/[id]`) showing targeting, an opener and pricing, but **no company count**. Then signup → package → Vodafone Cash with manual review → the campaign launches once on approval. | `components/funnel/start-flow.tsx`, `content/copy/plan.ts`, `server/plans/launch.ts` |
| Package quantity | A **balance of N companies**. Launch requests `creditsQuantity / creditsPerRecord` companies. It is not a promised count. | `server/plans/launch.ts`, `content/plans.ts` |
| Billing | Only qualifying delivered companies are charged. Duplicates and incomplete records are not. The maximum is reserved and the unused part released. | `POLICY.chargeOnDelivery`, `POLICY.reserveAndRelease`, `POLICY.searchFailure` |
| Expiry / subscription | The balance doesn't expire. One-time payment, no renewal. | `POLICY.noExpiry`, `POLICY.oneTime` |
| Payment | Vodafone Cash with manual review (Paymob is built but off). Refund within 30 days if no credit was used. | `POLICY.manualPayment`, `REFUND_TERMS` |
| Outreach | Gomexo never sends messages for the user. | `POLICY.noBulkSend` |
| Library / replacement | Real, but **manual**: an admin grants library access in /admin/data-center, and replacements are requested through the contact page. | owner, Dec 2026 |

## Audit summary

**Conversion blockers**
1. The hero had 2 CTAs, 3 pillars and a microcopy line competing.
2. 4 primary-styled CTAs had 4 different labels.
3. Pricing sat 7 sections down.
4. The hero microcopy («شوف تكلفة حملتك قبل ما تختار باقة») described an old flow.
5. "How it works" step 2 described the old builder.

**Trust blockers**
1. «الأكثر مبيعاً» couldn't be backed up.
2. «500 عميل محتمل … ومحدّثة» read as a guaranteed, verified count.
3. The library and replacement perks didn't say they're manual.
4. The decorative gradient circle and floating card looked like a template.
5. Trust copy was spread over 5 cards plus a 5-step payment block.

**Reading load**
- The same facts were repeated in the facts strip, hero pillars, trust «تقدر تعتمد على», final CTA and FAQ.
- The «قائمة خام vs حملة» comparison.
- 6 long legend bodies.
- 3-point use-case cards.
- FAQ side text.

**Technical**
- The hero was `100svh` on every size, with a 130%-wide gradient.
- `package_viewed` fired when the component mounted, even below the fold.

## Structure

| Before | After |
| --- | --- |
| Hero (2 CTAs + 3 pillars) | Hero (1 CTA + reassurance + quiet «شوف شكل النتيجة» link) |
| Facts strip | Facts strip (the one summary of the commercial terms) |
| How it works (4 steps) | How it works (3 steps = the real flow) |
| Product proof + raw-vs-campaign comparison | Product proof (annotated record, one-line legend) |
| Use cases (3 points per tab, primary CTA) | Use cases (2 points, secondary CTA with the prefilled deep link) |
| Trust (5 cards + 5-step payment) | Limits: «اللي بتاخده / اللي مش بنوعد بيه» + one source line |
| Pricing + library strip + trust bar | Pricing (cards + billing note + payment line + refund). The library strip and trust bar stay on `/pricing` |
| FAQ (6, with side text) | FAQ (4–6, purchase-only, depending on capabilities) |
| Final CTA (icon, blobs, body) | Final CTA (one line + CTA + reassurance) |

## Key copy

- **Hero A (control, outcome):** «بدل ما تدوّر على عملاء بالساعات، / لاقي الشركات المناسبة لخدمتك.»
- **Hero B (mechanism):** «اختار نوع النشاط والمنطقة، / وخُد الشركات ببيانات تواصلها.»
- Considered and rejected: «قايمة شركات تبيع لها خدمتك» (vague about the deliverable).
- **Supporting line:** «حدد نوع الشركات والمنطقة، وجوميكسو يجمعلك الشركات المتاحة ببيانات تواصلها في حملة منظمة.»
- **CTA A / B:** «اكتشف الشركات المناسبة لخدمتك» / «جهّز خطة حملتك ببلاش». The header uses the short form «اكتشف الشركات». All of them go to `/start`.
- **Reassurance:** «جهّز خطتك من غير تسجيل، وادفع بس لما تختار باقة.»
- **Pricing note (every surface):** «الرقم ده رصيد شركات بتستخدمه في حملتك. بتدفع بس على الشركات المؤهلة اللي بتتسلّملك — المكرر والناقص مش بيتحسب، واللي ماتستخدمش بيفضل في رصيدك ومش بينتهي.»
- **Plan cards:** the unit is «شركة» (glossary), not «عميل محتمل». «ومحدّثة» was dropped, the badge is «بننصح بيها», and the library and replacement perks say they're handled by the team or through the contact page.

## Analytics (existing first-party funnel; no new vendor)

| Brief's event | Event in this codebase |
| --- | --- |
| landing_view | `landing_page_view` (`components/public/utm-capture.tsx`) |
| hero_cta_click / primary_cta_click | `primary_cta_click` with `placement` from `data-cta` (hero, header, how, use-case, final, …) |
| pricing_view | `package_viewed`, now fired when the cards are actually visible (IntersectionObserver); `placement: home` on the landing page |
| pricing_cta_click | `package_selected` |
| faq_expand | **new** `faq_opened` with `label` = question id, once per question |
| campaign_start | `onboarding_started` |
| signup_complete | `registration_completed` (server) |
| checkout_start | `payment_started` (server) |
| purchase_complete | `payment_approved` (server, on admin approval only) |

All events need analytics consent and carry no PII (`sanitizeProps`). The admin funnel (`/admin/funnel`) reports by source, device and variant.

## Experiments

The old `hero` and `cta` tests were retired. The new keys are `headline` and `ctaCopy` (`lib/experiments.ts`), so old data never mixes with new. Old cookie entries are ignored, and returning visitors get fresh arms. Winners are judged on `payment_approved`, never clicks.

Backlog, run one at a time:

1. **Headline:** outcome (A) vs mechanism (B).
   - Primary metric: `payment_approved` per landing visitor.
   - Guardrail: `onboarding_started` rate.
   - Win: B or A ahead on approved payments with enough sample (the admin report flags small samples).
2. **CTA copy:** «اكتشف الشركات المناسبة لخدمتك» vs «جهّز خطة حملتك ببلاش».
   - Primary metric: `strategy_viewed` → `payment_started`.
   - Guardrail: `/start` abandonment (`onboarding_started` without `business_details_completed`).
3. **Pricing placement:** right after "How it works" vs the current position.
   - Primary metric: `package_selected`.
   - Guardrail: `payment_approved`.
4. Later: product screenshot vs a short real demo; current page vs an even shorter one; limits block before vs after pricing.

Don't call a winner without enough approved payments in each arm.

## "Alive" pass (Dec 19, 2026)

- **Hero:** the big brand circle is back behind the product preview, with a slow glow. A green "live" dot sits in the window title, and the campaign rows arrive one after another.
- **Premium redesign (same day, owner feedback):** the street-photos strip and the use-case tabs were removed. Order is now hero → facts card → how it works (timeline beside a workspace photo with floating product cards) → product example (dark section over a laptop photo) → what you get / don't promise (beside a Cairo storefront photo) → pricing → FAQ (beside a contact card on a photo) → full-width Cairo call-to-action.
  - Every photo is under the free Unsplash License, checked on its page, and credited on the page; none shows a customer. Sources and credits live next to the copy in `content/copy/home.ts`; `tests/unit/social-proof.test.ts` fails if a file or credit is missing.
  - Files are in `public/landing/photos/` (WebP).
- **Motion:** sections and cards fade up as they scroll into view, and cards lift on hover. Everything is CSS (`app/globals.css`, "Landing motion") plus `components/public/landing/reveal.tsx`. All of it turns off for `prefers-reduced-motion`, and content is never hidden without JavaScript.
- **Partners and client reviews** (`content/social-proof.ts`): both sections are built but **stay hidden until you add real entries**.

### Adding real reviews and partners

1. Get written permission: name, photo, quote, voice note, logo.
2. Put the files in `public/social-proof/clients/` (square photo ~400×400 WebP, audio MP3/M4A under 1 MB) and `public/social-proof/partners/` (logo SVG/PNG).
3. Add an entry to `TESTIMONIALS` or `PARTNERS`, with `consent` saying where the permission is recorded. Each voice note needs its `transcript`.
4. Run `npx vitest run tests/unit/social-proof.test.ts`. It fails if a file is missing or `consent` or a transcript is empty.

Each review card shows the quote, a voice-note player (play/pause, a waveform that fills as it plays, only one clip at a time), the text of what's said, and the photo, name and title. Five or more partner logos scroll as a strip; fewer sit in a row.

## Owner questions

1. Is the number-replacement guarantee limited to "number not working"? Is there a time window after delivery?
2. Who activates library access after approval, and how fast? The cards say «بيتفعّل لحسابك من فريقنا».
3. Do you have real customer quotes or logos you have permission to use? None exist, so none are shown (`TRUST.logos` is empty).
4. Do pending orders at `OFFER.endsAt` (2027‑01‑07) get the offer quantities?
5. Can the hero show a real (anonymised) product screenshot? `public/landing/product-campaign.png` is illustrative and shows AI fields, which are off in production, so the coded preview stays.

## Conversion pass 3 (Dec 19 2026)
Owner asks: stronger hero, no negative "what we don't promise" block, no «الدفع بفودافون كاش» on the landing page, relatable photos (no spice shop), and «عملاء» instead of «شركات» everywhere a visitor reads about the people they'll find.

- **Flow:** hero → business-type strip → pain → fix (new) → how it works → product proof → who it's for (new, links to /for pages) → why you can rely on it (positive, replaces the limits block) → pricing → FAQ → final CTA.
- **Hero:** headline A «لاقي عملاء جداد لخدمتك / في أي منطقة في مصر.», B «بطّل تدوّر على عملاء بالساعات. / خلّي جوميكسو يجمعهملك.»; rotating «عملاء من: مطاعم/عيادات/…»; check marks under the CTA; "new client" notification on the illustrative window. CTA A «اكتشف عملاءك المحتملين»; header «ابدأ ببلاش».
- **Honesty kept:** the limits (no buying intent, no sending on your behalf, contacts vary, how payment works) are still answered in the FAQ. Every "why you can rely on it" line is true today (POLICY, REFUND_TERMS).
- **Photos:** Vitaly Gariev / Unsplash License (people on calls, small teams). Illustration only, credited on the page.
- **Wording:** «عميل» in the pricing cards and billing note, FAQ, shared POLICY lines, footer and industry heroes. The `company` glossary term and in-app screens are unchanged.

## Landing v3 (Dec 19 2026)
Owner asks: nothing negative (an "old way" only as quiet gray struck-through text), less to read, a premium "big deal" look, the pain section rebuilt from scratch, no sample industries or sellers a visitor might not see themselves in, and the strongest social proof that is still real.

- **Flow (8 sections):** dark hero + white numbers card overlapping it (+ partners) → the shift («زمان» vs «مع جوميكسو») → how it works (3 cards with mini mock-ups) → who it's for (4 photo cards + «مجالك مختلف؟» → plain /start) → promises + social proof (the one dark band) → pricing → FAQ → final CTA over Cairo. Plus a sticky CTA on phones (once past the hero, the header CTA stays hidden) and a navy header over the hero and over the dark bands (`data-header-dark` on trust and final). The footer button is hidden on landing pages, because the final CTA sits right above it.
- **Hero:** badge «+150 نوع نشاط · 27 محافظة» on phones and tablets only, since on desktop the numbers band shows it in the same view (from `CATEGORIES`/`GOVERNORATES`, tested); A «لاقي عملاء جداد لشغلك / في أي محافظة في مصر.», B «حدد مين عميلك، / وجوميكسو يجمعهملك.»; one shared sentence (`HERO_SUB`); CTA A «جهّز خطة عملائك ببلاش», B «ابدأ ببلاش دلوقتي». The product window is neutral (no industry, blurred placeholder names, one governorate) and labelled. The "receipt" card shows what is counted. Struck through: «عميل مكرر» and «من غير بيانات تواصل», the only two things the pipeline really skips without charging. Do NOT add «مش مطابق لشروطك»: clients outside the chosen area or type are still delivered and charged (`minMatchScore` defaults to 0). Industry pages get smaller desktop type when the headline is long (over 48 characters).
- **Experiments:** keys are now `heroV3` / `ctaV3`. Old `headline` / `ctaCopy` data is not comparable.
- **Numbers:** capability numbers only (types, governorates, no expiry, refund days). No database or customer counts on the landing page.
- **Removed:** business-type rotator and strip, the example campaign («مطاعم في الجيزة»), the lead-anatomy section, highlights and results showcase.
- **FAQ:** positive questions, ordered intent → try → expiry → contacts → failure → payment. «إزاي بدفع؟» (only while checkout is on) is the one place the payment method is named. The limits (no buying intent, you do the sending) are still in the intent answer, phrased as who does what.
- **Pricing cards (shared):** «بنفس السعر لحد 7 يناير» (from `OFFER.endsAt`, Cairo time) instead of «لفترة محدودة»; refund line without a «خلال» promise; replacement line rewritten; Excel line (which carries the map link, since the map link exists only in the export) only while export is live; «جوميكسو» instead of «GomeXo». The Growth button reads «احجز العرض» only while the offer runs, then «اختار باقة النمو». Card colours use the `cta` token, so colour arm B is consistent (arm A is unchanged, same blue). On the landing page the note under each button is hidden because the trust band right above says it; /pricing keeps it. The /pricing copy says «عميل/عملاء» instead of «شركة/شركات», and the footer and /for titles use the audience-card names (`Industry.label`). `content/plans.ts` and `content/social-proof.ts` are now in the copy QA scan.

### Social proof system
- **Review collector:** for customers with an APPROVED package order AND a delivered, non-demo campaign (free credits, library grants, course credits and the trial do not count), so the «اشترى باقة» badge is always true. After such a campaign, the results page shows «رأيك يفرق معانا». The customer gives stars, a sentence, name/title, an optional voice note (recorded in the browser or uploaded, ≤30 s, ≤2 MB) and photo, and ticks consent to publish. Without consent the review is private feedback. Admins approve in **/admin/reviews**; a review with a voice note needs its written text first. Approved reviews appear in the dark band with a «اشترى باقة» badge. There is no average rating: it would be built only from approved reviews, which is misleading. Photos and voice notes load from `/api/reviews?media=<id>&kind=photo|audio`, which re-checks approval and consent on every request and redirects to a fresh signed link (no link on the page ever expires). The consent text names everything published: name, job title, business name, words, voice and photo.
- **Founder card:** set `FOUNDER.enabled = true` in `content/social-proof.ts` and fill `BUSINESS.ownerName` (and optionally `FOUNDER.photo`). «كلّمني» opens WhatsApp if `BUSINESS.whatsapp`/`phone` is set, else /contact.
- **Contact card:** shown when `BUSINESS.whatsapp`/`phone` or `email` is filled.
- **Preview placeholders:** `content/social-proof-mocks.ts`. Shown only in local dev, on Vercel preview deployments, or with `?proof=preview` — every placeholder is tagged «تجريبي» and the page shows a banner. Normal visitors of the live site never see them (unit-tested).

### Owner actions
1. `npx prisma db push` (adds the `customer_reviews` collection index; reviews work without it, but the one-review-per-customer index needs it).
2. Fill `BUSINESS.ownerName`, `whatsapp`/`phone`, `email`; set `FOUNDER.enabled = true`; add a founder photo.
3. Approve reviews in /admin/reviews as they come in.
4. Check the look with placeholders: open `/?proof=preview`.

## Landing v4 — all light (Dec 20 2026; log the deploy date here when it ships)

Owner: the dark → light → dark alternation was off-putting. Make it all light, with sections that are distinct but clearly one family, more professional and convincing, and a better hero figure. Remove «معمول لكل اللي بيبيع لأصحاب الأنشطة.».

- **Surfaces.** A white page. Inset rounded panels (hero on sky, How on mist, pricing on sky, the final Cairo photo under a white wash) alternate with open white sections (Shift, Trust, FAQ). Shared: one eyebrow chip + H2 grammar, one radius ladder, three shadows (`shadow-mk-card`, `shadow-mk-float`, `shadow-mk-disc`), and the circle motif. No navy anywhere. The header is always white (no blur below sm). theme-color is #ffffff (the page-level navy override was removed). `PANEL`/`SURFACE` and `MkSection framed surface=…` live in components/public/landing/ui.tsx; /pricing and the funnel keep the old defaults.
- **Hero figure «حملتك + كارت العميل».** A white campaign sheet (brief tokens, clients arriving, no columns or phones) on the big blue→teal disc (orbit rings, dots and a sonar pulse from sm). The first client is lifted out as a card: masked phone, channel tiles (missing ones dimmed, never crossed), and a status that slides once «جديد» → «اتواصلت» (the buyer's own action, never a promised reply). One `role="img"` label, plus «مثال توضيحي» on the sheet and the card. With reduced motion, everything shows its final state. The toast is gone; the receipt moved to Trust.
- **Removed.** The Audiences section (/for pages stay in the footer's «حسب نشاطك»), Shift row 4 with its labels and result pill, the trust ribbon, the final eyebrow, and the repeated micro lines under the How and pricing CTAs.
- **Billing wording.** The receipt reads «عميل وصلك — بيتحسب» (not «مؤهل», since off-criteria clients ARE charged). BILLING_NOTE, POLICY.chargeOnDelivery and the pricing units now name the exact free cases: duplicates, no contact channel, or a requirement the buyer set (e.g. «لازم تليفون»).
- **A/B.** The sub now says «نوع نشاط عملائك». It is shared by both arms, so the heroV3/ctaV3/color keys stay. Compare arms only on data from the v4 deploy date; never pool with v3.
- **Tests.** tests/unit/landing.test.ts guards no dark surfaces, no phone blur, no audiences and truthful billing. tests/e2e/marketing.spec.ts checks light surfaces (canvas-resolved colours), the white theme-color and a light header while scrolling.

## Landing v5 — the whole product is dark (Dec 21 2026)

Owner request: "make the full website in dark mode … not some light and some dark sections", a new hero figure, and sample reviews/partners until real ones exist.

- **Scope: everything.** Public site, /start funnel, auth, dashboard and admin share one dark theme. `app/globals.css` `:root` tokens are dark (canvas #060B19, background #070D1E, card #0D1630, popover #111C3A, border #1F2C4F, text #E8EEFA / #9AA9C7, blue CTA #3B67D6, mint #16D3CA); the `mk-*` marketing tokens keep their names but are dark (mk-ink is now the LIGHT heading colour). `<html class="dark">`, `color-scheme: dark`, theme-color #070D1E.
- Hard-coded light classes were converted by a one-off codemod (bg-white → bg-card, pastel tints → `X-500/10–25`, dark text → light, light hex → navy tints), then each area was hand-checked.
- **Hero figure:** a dot-matrix map of Egypt (`components/public/landing/egypt-map.ts`, hand-traced, decorative) on the blue glow. The chosen area pulses, clients light up around it, and the campaign panel shows a count-up, the brief and three neutral rows. Labelled «مثال توضيحي»; no industry, seller or real names.
- **Samples:** until real entries exist, sample reviews (roles, no personal names, no «اشترى باقة» badge, no audio), partner slots and the founder card show to every visitor with a «نموذج» tag and a note under the reviews heading. Real entries replace them automatically. Sample CONTACT details (fake phone/email) render only in preview mode (`?proof=preview`), because a visitor could try to use them.
