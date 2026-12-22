# Gomexo UI guidelines — Direction B «بنكي»

Full spec: [`.audit/reports/design-system-b.md`](../.audit/reports/design-system-b.md). Component map: [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md). Live preview: `/design` (dev only).

Arabic, RTL, light everywhere. Fonts: Noto Sans Arabic (text), Noto Kufi Arabic (display), Inter (numbers, `.num`), set with `next/font` in `app/layout.tsx`.

## The feel

A Cairo SMB owner should feel this is as safe as his bank *before* he opens Vodafone Cash to pay a brand he has never heard of. Calm, exact, quiet: paper surfaces, navy ink, one action blue, numbers that line up, nothing bounces.

Four owned motifs, and only these: **guilloche fine-lines**, **the statement line** (a client = a line with a source and a date), **masked numbers** (`010 •••• ••82`), **receipt + transfer tracker**.

**Never:** gradient text, glassmorphism, neon glows, macOS traffic lights, emoji icons, infinite decorative loops, more than one navy band per page.

## Rules

1. **One action colour.** `bg-primary` (`#1748C4`) for the ONE primary button per view, links and focus. Teal is a small live/verified signal only (never text). Status colours (`success`, `warning`, `destructive`) only for meaning, via `components/kit/status.ts`.
2. **Tokens only.** No hex, no `rgba(0,0,0,…)` shadows in JSX. Use `bg-card`, `bg-canvas`, `text-muted-foreground`, `border-border-strong`, `shadow-card`, etc.
3. **Type floor 14px.** `text-meta`/`text-xs` is 14px; nothing smaller. Body 16px on phones. No arbitrary `text-[…]` sizes. No `tracking-*` on Arabic. Weights 400–700.
4. **Numbers:** prices, KPIs, phones, references and table numerics use `.num`. Phones, emails, URLs and references go in `<bdi dir="ltr" className="num">`. Table numerics `text-end num`.
5. **Touch:** every interactive element ≥44×44px at 375px. Buttons: `sm 40 · default 44 · lg 48 · xl 56` (all lifted to 44 on touch). Fields: `md 44` app, `lg 48` public/auth/funnel/payment, `xl 56` hero bar; mobile field text ≥16px.
6. **RTL:** logical utilities only (`ms- me- ps- pe- start- end- text-start text-end border-s rounded-e-…`). Forward = left (`ArrowLeft`, `ChevronLeft`); back = `ChevronRight`. Progress grows from the start (right). Charts plot in `dir="ltr"`. Navigation sheets open from the right; filters/details from the left; dialogs are bottom drawers on phones (`ResponsiveDialog`).
7. **Forms:** label above (`FIELD_LABEL`), optional suffix `(اختياري)`, helper `FIELD_HELP`, error `FIELD_ERROR` with `role="alert"` and `aria-invalid` on the field. In funnels keep the CTA enabled and validate on tap (scroll to the first missing field).
8. **States:** every list has loading (`LoadingRows`/`Skeleton` at real size), empty (`EmptyState` with a preview and ONE action) and error (`ErrorState` + «جرّب تاني»).
9. **Mobile action bar:** one sticky `ActionBar` per screen, page reserves `pb-28`; it hides while the keyboard or the consent bar is open.
10. **Honesty:** examples are labelled «مثال توضيحي — مش بيانات حقيقية» (a caption, not an amber pill). Never invent counts, logos, ratings or payment methods. Real records shown before payment are masked on the server.

## Motion

Only `transform`, `opacity` and colour. Hover 120ms, press 180ms, overlays 240ms, sheets 320ms, one-off showcase 480ms. Animate once: hero statement rows, tracker fill, plan-reveal count-up, marketing section entrance. **Never animate** pricing, receipts, FAQ, final CTA, legal text, prices, anything inside the app or admin on scroll, or the logo. Allowed infinite: loading spinner, skeleton pulse, the teal `LiveDot` while a campaign runs or a payment is in review. Everything respects `prefers-reduced-motion`.

## Layout

- Marketing: `container-page` (max 1152px), sections `py-16 md:py-24`, alternate `bg-background` / `bg-canvas` full-bleed bands, at most one `surface-ink` band per page.
- `/start`, auth: form column `max-w-[36rem]`; desktop 2 columns with the plan summary.
- App: `Page` (max 90rem, `pb-24` on phones for the action bar); KPI row `grid-cols-2 lg:grid-cols-4`.
- Admin: same shell, wider (`max-w-[100rem]`).

## Consent bar

Bottom bar, `bg-popover`, 3 equal 44px buttons in one row on phones («موافق على الكل», «الضروري بس», «اختار بنفسك»). Accept-all and necessary-only share one style (equal prominence). It waits up to 4s for a moment it covers no page action, reserves its height at the bottom of the page, sets `html[data-consent-open]` (sticky bars hide) and never returns once a choice is stored.

## Experiments

Only the `heroV4` headline test runs (`lib/experiments.ts`). The green/blue button-colour test was retired: everyone sees the blue primary.
