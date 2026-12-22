# Gomexo design system — Direction B «بنكي» (Dec 21 2026)

**Source of truth:** [`.audit/reports/design-system-b.md`](../.audit/reports/design-system-b.md). This page is the short map of what is in the code. Live preview of every component and state: **`/design`** (dev only, `app/(dev)/design/page.tsx`; 404 in production).

**Direction:** «كشف حساب عملاءك» — the best Egyptian banking app. White paper on a cool blue-grey canvas, navy ink, ONE action blue, and the visual language of money handled well: statements, receipts, masked numbers, guilloche fine-lines, transfer trackers. **Light everywhere** (site, funnel, auth, payment, dashboard, admin). `<html>` has no `dark` class; an optional `.dark` palette exists but is off.

## Tokens (`app/globals.css`)

| Token | Hex | Use |
|---|---|---|
| `background` / `card` / `popover` | `#FFFFFF` | page sections, cards, menus |
| `canvas` | `#F4F7FB` | alternating sections, app main area, auth, /start |
| `foreground` (ink) | `#0A1B3D` | headings, body (16.98:1) |
| `muted-foreground` | `#51607A` | secondary text (6.36:1) |
| `subtle-foreground` | `#64728A` | placeholders, timestamps (smallest grey, never on `muted`) |
| `primary` / `-hover` / `-press` | `#1748C4` / `#123A9E` / `#0F3185` | THE action colour, links, active nav, focus |
| `secondary` · `muted` · `accent` | `#EEF2F8` · `#F1F4F9` · `#EAF0FD` | secondary button · disabled/table head · selected/hover |
| `teal` / `teal-ink` | `#00A3A3` / `#007A7C` | live dot, security stripe (decor, never text) |
| `success` · `warning` · `destructive` (+ `-soft`, `-ink`) | `#0E7A50` · `#B45309` · `#C8322B` | status only |
| `border` · `border-strong` · `input` | `#DDE4EF` · `#C5CFDF` · `#8291AA` | hairlines · dashed rules · field borders (3.19:1) |
| `ink` / `ink-muted` | `#0A1B3D` / `#B9C7E3` | the navy island (`surface-ink`) |
| `chart-1..5` | `#1748C4 #00898A #B87700 #7C5CDB #7B8AA3` | series |

Radius: controls 10px (`rounded-lg`), cards 14px (`rounded-xl`), dialogs / balance card 18px (`rounded-2xl`). Shadows are layered and ink-tinted: `shadow-card`, `shadow-raised` (recommended receipt), `shadow-primary` (primary button), `shadow-bar` (bottom bars). Motion: `--dur-1..5` (120–480ms), `ease-out` = `cubic-bezier(.2,.8,.2,1)`.

Utilities: `num` (Inter, tabular), `container-page`, `surface-ink`, `leader` (dotted leader), `perforated` (receipt edge), `security-stripe`, `track-fill-x/y`, `live-ping`.

## Type

Noto Sans Arabic (text, `font-sans`), Noto Kufi Arabic 600/700 (`font-display`), Inter for numbers only (`.num`). Scale: `text-display` 34→60, `text-h1` 26→40, `text-h2` 22→30, `text-h3` 18→22, `text-lead` 17→20, `text-body`/`text-base` 16, `text-sm` 15, `text-meta`/`text-xs` 14 (the floor), `text-price` 36→52, `text-kpi` 24→32. No letter-spacing on Arabic (tracking tokens are 0).

## Primitives (`components/ui`, shadcn restyled through tokens)

| Component | Notes |
|---|---|
| `Button` | variants `default secondary outline ghost destructive success link`; sizes `sm 40 · default 44 · lg 48 · xl 56 · icon 44 · icon-sm 40` (all ≥44 on touch); `loading`, `block` |
| `field.ts` | `FIELD_BASE`, sizes `sm md lg xl`, `FIELD_LABEL`, `FIELD_HELP`, `FIELD_ERROR`, `FIELD_OPTIONAL`, `FIELD_OPEN`, `nativeSelectClass()` for a native `<select>` (chevron from the `native-select` utility) (Input, Textarea, Select, SearchSelect) |
| `Card` | `variant`: `default flat muted interactive raised receipt statement ink` |
| `Badge` | `tone`: `neutral info success warning danger live solid outline locked`; `dot` |
| `Tabs` | `TabsList variant="segmented"` (default) or `"underline"` |
| `ToggleGroup variant="chip"` | filter chips (44px on phones, row scrolls) |
| `Dialog` / `AlertDialog` / `Drawer` / `Sheet` | light, `bg-ink/40` overlay, 44px close; `DialogIcon` |
| `ResponsiveDialog*` | Dialog ≥640px, bottom Drawer below — same API |
| `Table` | sticky muted header, 48px rows, `hover:bg-canvas`, selected = accent + start bar |
| `Toaster` (sonner) | light only; bottom-center on phones, bottom-left on desktop; max 3 |
| `Skeleton` | `bg-muted`, `delayed` (150ms) |
| `Sidebar` | 16rem / 4rem rail, 44px items, active start bar, primary count badge |

## Kit (`components/kit`)

| Module | Exports |
|---|---|
| `index.tsx` | `Page PageHeader Panel Grid PanelLink SectionTitle HueDot TrendChip KpiStrip KpiCard PromoCard ActivityFeed StatusPill DataTable (rows + renderCard → phone cards) EmptyState (preview) GhostLines ErrorState SkeletonBlock LoadingRows Callout DetailList ProgressBar Steps` |
| `status.ts` | `TONE_SOFT`, `TONE_SOLID`, `ORDER_STATUS`, `JOB_STATUS`, `LEAD_STATUS`, `statusTone()`, `waitTone()` — the ONE status mapping |
| `status-badge.tsx` | `OrderStatusBadge`, `JobStatusBadge`, `StatusBadge`, `LiveDot` |
| `tracker.tsx` | `Tracker` — «تم ✓ · جاري · لسه», vertical <1024px, horizontal above |
| `statement.tsx` | `StatementCard`, `StatementLine` (`masked`, `locked`, `animateIndex`), `StatementGhostLine` |
| `receipt.tsx` | `Receipt` (`featured`, `tag`), `ReceiptRow`, `ReceiptTotal` |
| `action-bar.tsx` | `ActionBar` — sticky mobile bar; hides with the keyboard and while the consent bar shows |
| `tabs.tsx` / `chart.tsx` | `SegmentedTabs`, `BarChart` (LTR plot; bars shrink and labels thin out for long series, the data table is screen-reader only) |

## Brand (`components/brand`)

- `Logo` — `GWLogo.png` + Kufi wordmark; `tone="light"` on navy.
- `Guilloche` — `variant="rosette" | "wave"`, static SVG in `currentColor` (`text-primary/[0.07]` on paper, `text-white/[0.08]` on navy).
- `PayMarks` — neutral text chips. **Vodafone Cash only by default.** InstaPay renders only when passed in `methods` AND `PAY_METHODS_CONFIG.instapay` is turned on (owner has not confirmed it). No official logo files yet: never draw or imitate a brand logo.

## Helpers

`lib/mask.ts`: `maskPhone("01012345482") → "010 •••• ••82"`, `maskName("عيادة د. محمد للأسنان") → "عيادة د. م•••• للأسنان"`, `maskRef`, `maskEmail`. Mask on the server.

## Removed names

The legacy shim is gone (WP7): `mk-*`, `cta`, `mint`, `brand-*`, `gw-*` colour names, `theme-dark` / `theme-light`, the button variants `navy` / `accent` / `soft` and the badge `variant` prop no longer exist. Using one produces no style, and `tests/unit/design-system.test.tsx` fails if the shim comes back. `_legacy/` is an uncompiled archive and still mentions them.
