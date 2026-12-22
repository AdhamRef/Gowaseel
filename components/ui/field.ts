/**
 * ONE look for every form control in the product (Direction B, §5.2 of
 * .audit/reports/design-system-b.md): text inputs, textareas, native and Radix
 * selects, and the searchable pickers (components/inputs/search-select.tsx).
 *
 * Borders use `--input` (#8291AA, 3.19:1 on white, meets WCAG 1.4.11).
 * Mobile text is always ≥16px (no iOS zoom).
 *
 * Sizes: `sm` 40 dense filters, `md` 44 the app default, `lg` 48 public pages,
 * auth, /start and payment, `xl` 56 the hero brief bar.
 */
export type FieldSize = "sm" | "md" | "lg" | "xl"

/** Border, surface, text, hover, focus, invalid and disabled states. */
export const FIELD_BASE =
  "w-full min-w-0 border border-input bg-card text-foreground shadow-xs outline-none " +
  "transition-[border-color,box-shadow] duration-[var(--dur-1)] placeholder:text-subtle-foreground " +
  "hover:border-foreground/45 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:outline-none " +
  "aria-invalid:border-destructive aria-invalid:ring-4 aria-invalid:ring-destructive/12 " +
  "disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:border-border-strong"

/** Height, radius, padding and type size per size (single-line controls). */
export const FIELD_SIZE: Record<FieldSize, string> = {
  sm: "h-10 rounded-md px-3 text-base sm:text-sm",
  md: "h-11 rounded-lg px-3.5 text-base md:text-sm",
  lg: "h-12 rounded-lg px-4 text-base",
  xl: "h-14 rounded-xl px-4 text-base",
}

/** Multi-line: same look, no fixed height. */
export const FIELD_AREA: Record<FieldSize, string> = {
  sm: "rounded-md px-3 py-2 text-base sm:text-sm leading-6",
  md: "rounded-lg px-3.5 py-2.5 text-base md:text-sm leading-7",
  lg: "rounded-lg px-4 py-3 text-base leading-7",
  xl: "rounded-xl px-4 py-3.5 text-base leading-7",
}

/** Open state for pickers (the field keeps its focus look while its list is open). */
export const FIELD_OPEN = "border-primary ring-4 ring-primary/15"

export const fieldClass = (size: FieldSize = "md") => `${FIELD_BASE} ${FIELD_SIZE[size]}`
export const areaClass = (size: FieldSize = "md") => `${FIELD_BASE} ${FIELD_AREA[size]}`

/** Label above a field. Optional suffix: `<span className={FIELD_OPTIONAL}>(اختياري)</span>`. */
export const FIELD_LABEL = "mb-1.5 block text-meta font-semibold text-foreground"
export const FIELD_OPTIONAL = "font-normal text-subtle-foreground"
/** Helper line under a field. */
export const FIELD_HELP = "mt-1.5 text-meta text-muted-foreground"
/** Error line under a field (render with role="alert" and an AlertCircle size-4; the field gets aria-invalid). */
export const FIELD_ERROR = "mt-1.5 flex items-start gap-1.5 text-meta text-destructive-ink"

/**
 * Native <select> (dense admin filters only; public pages use the searchable
 * picker or the Radix select). The chevron is the `native-select` utility in globals.css.
 */
export const NATIVE_SELECT = "native-select pe-10 [&>option]:bg-popover [&>option]:text-foreground"
export const nativeSelectClass = (size: FieldSize = "sm") => `${fieldClass(size)} ${NATIVE_SELECT}`
