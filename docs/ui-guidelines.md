# Gomexo UI guidelines — "workspace" (Clay-style)

The product works like Clay: **sources → tables → lists → export**. Every search the user runs
creates a *table* of results; *lists* collect rows across tables; *templates* are pre-configured
searches. The UI should feel like a calm, professional spreadsheet workspace.
Arabic, RTL, Cairo font (`--font-app`, set in `app/layout.tsx`).

## Principles

1. **Monochrome first.** White work surfaces, warm off-white sidebar (`bg-sidebar` / `#fafaf9`),
   warm-grey hairlines (`border-border` = `#e9e9e6`). Text is `text-foreground` (`#18181b`) and
   `text-muted-foreground` (`#6b6b66`). Faint text `#9b9b96`.
2. **Black primary actions.** `<Button>` default is solid ink. One primary button per view.
   Secondary = `variant="outline"` (white, hairline, `shadow-xs`). Toolbars use `variant="soft"` or `ghost`.
3. **Colour comes from small pastel icon tiles**, not from fills: `<HueDot hue="blue|violet|emerald|amber|coral|teal|magenta|slate" icon={…} />`.
   Never gradient-filled buttons or navy banners; textures and glows only via the premium layer below.
4. **Focus/selection colour** is `focus` (`#5b6cf0`): `ring-focus/40`, `bg-focus`, selected cells `bg-[#f3f4fe]`.
   Brand magenta is for the logo and rare marketing accents only.
5. **Airy pages, dense tables.** Pages: `Page` (max 1180px, generous padding). Tables: `Workspace`
   (full-bleed) with 36px rows, 13px text, vertical cell borders, sticky header and first column.
6. **Radii:** controls `rounded-md` (6px), cards/panels `rounded-xl` (10px), dialogs `rounded-xl`,
   status tags `rounded-full`. **Elevation:** none on cards; `shadow-xs` on outline buttons; menus/dialogs use the global tamed shadows.
7. **Typography:** page title `text-[22px] font-semibold`; section title `text-[15px] font-semibold`;
   panel title `text-sm font-semibold`; body 13–14px; meta `text-xs text-muted-foreground`.
8. **Straight to the point.** One screen per task where possible (the search builder is a single
   screen with a live cost, not a wizard). Show cost before charging. Empty states always offer the next action.

## Layout

- App shell (`components/app/app-shell.tsx`): sidebar = workspace switcher, notifications, search (Ctrl K),
  **"+ جديد"** create menu (`CREATE_ITEMS` in `nav.ts`), nav, credits meter, help. No desktop top bar —
  pages own their header. Mobile: slim top bar.
- `Page` already includes padding (`px-4 sm:px-6 lg:px-10`, `pt-6/8`, `pb-16`). Don't add outer padding.
- `Workspace` is for full-bleed table views (results, list detail): a 48px header row (breadcrumb + actions),
  a toolbar row, then the grid.

## Building blocks

- `components/kit`: `Page`, `Workspace`, `PageHeader` (with `back`), `SectionTitle`, `Panel` (+ `PanelLink`),
  `KpiStrip`, `KpiCard`, `StatusPill`, `DataTable`, `EmptyState`, `ErrorState`, `Callout`, `DetailList`,
  `ProgressBar`, `Steps`, `HueDot`, `SkeletonBlock`, `LoadingRows`, `focusRing`, `cardBase`.
- `components/kit/tabs`: `SegmentedTabs`.
- `components/ui/*`: `Button` (`default` ink, `outline`, `soft`, `secondary`, `ghost`, `accent`, `destructive`, `link`;
  sizes `sm` 28px, `default` 32px, `lg` 36px, `xl` 40px marketing), `Input`/`Select`/`Textarea` (36px), `Dialog`, `Sheet`, `DropdownMenu`, …

## Marketing site & auth

- Background `bg-cream` (`#fbf9f5`) sections alternating with white; big confident type
  (hero `text-4xl sm:text-6xl font-bold tracking-tight`), black primary CTA, outline secondary CTA.
- Product shots are honest UI mockups (a table with coloured column icons), labelled "مثال توضيحي".
- Logo bar / use-case cards / feature rows with pastel `HueDot` tiles; pricing as clean cards.
- Auth: centred single column on `bg-cream`, logo on top, Google button first, then email.
- Onboarding: one question per screen, big selectable tiles, thin progress bar on top.

## Premium layer (light textures & highlights)

The workspace should feel crafted, not empty. Use these — lightly, one texture per surface:

- **Textures** (`app/globals.css`): `bg-grid-lines` (28px blueprint grid), `bg-dots` (16px dot grid), always faded with
  `mask-radial-top` / `mask-radial` / `mask-fade-b`. Dark surfaces: `bg-grid-lines-dark`, `bg-dots-dark`.
- **Glows**: `glow-pastel` (violet/blue/peach spotlights at the top), `glow-violet` (single soft wash).
- **Highlights**: `border-gradient` (1px pastel gradient ring — the ONE featured thing on a screen: hero prompt, best-value
  package, selected plan), `hover-gradient` (ring appears on hover — interactive cards), `card-sheen` (white→off-white
  with soft depth — raised cards), `text-gradient-brand` / `marker` (one accent word in a marketing headline),
  `surface-ink` (black surface with pastel glows — closing CTA bands, max one per page).
- **Kit**: `<Backdrop variant="grid|dots|none" glow />` inside a `relative isolate` parent. Every `Page` already draws a
  faded grid + glow band behind its header (`backdrop={false}` to opt out). `PageHeader icon={<Icon />} hue="…"` shows a
  framed pastel icon tile — give every top-level page one. `EmptyState` draws a dotted halo.
- Hero areas: `relative isolate overflow-hidden rounded-2xl border bg-white` + `<Backdrop />`, generous padding.

## Don'ts

Navy surfaces/gradients and the deleted `HeroBanner`/`WizardRail`/`TextureLayer` are gone — don't reintroduce them. No heavy or saturated textures, no stacked glows, no gradient-filled buttons. No `rounded-2xl`+ on controls,
no coloured shadows, no `font-extrabold` outside the marketing hero.

## Theme palette (Oct 2026)

The look is calm and trustworthy, like a lead-data SaaS: mostly navy and slate on white, one restrained accent. No neon gradients, no saturated fills.

| Role | Colour | Use |
|---|---|---|
| Primary: Deep Navy | `#101827` | Headings, main text, dark bands, tooltips |
| Accent: Mint Teal | `#16D3CA` | Small accents only: underline markers, the email header rule, decorative dots. Badges use its tint `#E8FBFA` with `#0A6B66` text. Never a large fill or a button. |
| Secondary: Blue | `#3B67D6` (`--cta`; hover/small text `#2B4FB5`) | **Primary buttons** (`<Button>` default, marketing and sidebar CTAs), checked toggles, current step, selected chips (tint `#EEF2FA` + `#2B4FB5`), links, focus rings, progress bars |
| Background: Off White | `#F8FAFC` | Page backgrounds and the sidebar |
| Surface: White | `#FFFFFF` | Cards, dialogs, tables |
| Text: Slate | `#64748B` | Secondary text and descriptions |

Icon tiles and status pills use muted tints (navy, blue and teal families, plus quiet amber, rose and emerald for meaning). Background glows are kept very faint (alpha ≤ 0.06).

### Button-colour experiment

Primary buttons use `--cta`. The A/B experiment `color` (lib/experiments.ts) splits marketing visitors 50/50:
- **A:** trust blue `#3B67D6`.
- **B:** deep green `#0E837D`. It means "go" and growth, and stands out from the blue links.

An inline script in `app/layout.tsx` sets `data-cta="B"` on `<html>` before first paint, so there is no flash. A visitor keeps the same arm inside the app.

Judge the result in `/admin/funnel` → «تجارب A/B» → «C — لون الزرار», on **approved paid customers and revenue**, not clicks. When there's a winner, set it as the default `--cta` and remove the experiment.
