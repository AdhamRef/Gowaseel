# Gowasel design system (2026)

Calm, airy SaaS UI: light canvas `#F3F5FA`, floating white cards (`rounded-[22px]`, hairline border, soft navy shadow), generous spacing, one clear primary action per screen. Arabic RTL first, mobile first.

## Brand

| Token | Hex | Use |
|---|---|---|
| `brand-navy` | #0D1164 | headings, numbers, active nav, info |
| `brand-plum` | #640D5F | depth, gradients |
| `brand-magenta` | #EA2264 | primary accent, links, focus ring, highlighted chart bar |
| `brand-coral` | #F78D60 | warm accent, gradients |

Utilities (`app/globals.css`): `.brand-cta` (magenta→coral; default `<Button>`), `.brand-canvas`, `.brand-text`, `.brand-chip`. Logo: `<Logo />` (`components/brand/logo.tsx`).

## Kit (`components/kit`)

Server-safe (`@/components/kit`):

| Component | Use |
|---|---|
| `Page` | page wrapper (max width + vertical rhythm) — every page starts with it |
| `PageHeader` | title, description, `actions`, optional `back={{href,label}}`, `eyebrow` |
| `Panel` | the card. `title`, `description`, `actions`, `padded={false}` for edge-to-edge tables |
| `KpiStrip` / `KpiCard` | KPI row with `HueDot` (coral, emerald, navy, magenta, plum, amber) + `TrendChip` |
| `PromoCard` | gradient call-out with badge + white CTA (one per screen max) |
| `ActivityFeed` | timeline with colored tags |
| `DataTable` | airy table: `caption`, `head`, rows as `<tr><td>` |
| `StatusPill` | status chip: tones `neutral, info, success, warning, danger, brand` (`dot` optional) |
| `Callout` | inline notice: `info, warning, success, danger, demo` |
| `EmptyState`, `ErrorState`, `LoadingRows`, `SkeletonBlock` | states — every data view needs loading, empty and error |
| `DetailList` | key/value grid for detail pages |
| `ProgressBar`, `Steps` | progress / multi-step flows |

Client: `BarChart` (`@/components/kit/chart`), `SegmentedTabs` (`@/components/kit/tabs`).

shadcn primitives in `components/ui/*` are already restyled (buttons `rounded-xl`, inputs `h-11 rounded-xl bg-slate-50/70`, dialogs `rounded-[24px]`). Button variants: `default` (brand CTA), `outline`, `secondary` (soft slate), `ghost`, `navy`, `destructive`, `link`; sizes `sm`, `default`, `lg`, `icon`.

## Rules

1. One primary (gradient) button per view; secondary actions use `outline`/`secondary`/`ghost`.
2. Numbers: `tabular-nums`, big values `text-brand-navy font-bold`; labels `text-slate-500/600`.
3. Use `StatusPill` for every status (map via `JOB_STATUS` / `ORDER_STATUS` in `lib/client/format.ts`).
4. Demo data always shows `<Callout tone="demo">`.
5. Copy: short Egyptian Arabic, say what happens next, never invent claims.
6. Tables collapse to stacked cards below `sm` when they have more than 4 columns.
7. Accessibility: labels for every input, `aria-current` for nav, focus ring `ring-brand-magenta`, respect `motion-reduce`.
8. Don't hand-roll card/border/shadow styles — use `Panel`.

## Marketing V2 (homepage, `/for/[industry]`, `/start`, `/pricing`)

Tokens live in `app/globals.css` (`@theme`, prefix `mk-`) — **the values there are authoritative**; this table lists roles only. Tints, hazes and shadows are derived from the tokens with `color-mix()`, so changing a token re-colours everything.

| Token | Role |
|---|---|
| `mk-ink` | headings, key numbers |
| `mk-body` / `mk-muted` | body copy / metadata (keep AA on white and on `mk-canvas`) |
| `mk-plum` (`-deep` on hover) | the brand colour: the ONE primary button per view, step numbers, checks, selection |
| `mk-pink` | accent for LARGE text and decoration only (hero accent line) — must reach 3:1 on white |
| `mk-pink-ink` | small accent text (eyebrows, links) — AA (4.5:1) |
| `mk-canvas` / `mk-line` / `mk-tint` | alternating section bands / hairlines / icon tiles |
| `rounded-mk-card` / `rounded-mk-frame` | cards / product frames |
| `shadow-mk-card` / `shadow-mk-frame` | the only two elevations |

Utilities: `.mk-haze` (hero light, CSS only), `.mk-fade-b` (product frame fades into the page).
Primitives: `components/public/landing/ui.tsx` (`BTN_PRIMARY`, `BTN_SECONDARY`, `CARD`, `MkSection`, `MkHeading`, `StepNumber`).
Template: `components/public/landing/landing-page.tsx`.

Rules:
1. **Claims follow capabilities.** Pages read `getPublicCapabilities()` (`server/public/capabilities.ts`): AI, export, free preview, checkout and source names are shown only when live. Copy that depends on one comes in pairs (`subheadline` / `subheadlineData`, FAQ `a` / `aData`).
2. Product visuals use the real components (`ResultsTable`) with labelled rows from `landing/demo-data.ts` (`.example` domains, masked phones) and always show `ExampleBadge`.
3. Every primary CTA opens `/start` (industry pages: `/start?industry=…`). There is no second builder.
4. No letter-spacing on Arabic text; Arabic headings need line-height ≥ 1.2.
5. Packages are highlighted only by a computed fact (fits the visitor's campaign, or per-company saving) — never "most popular".
