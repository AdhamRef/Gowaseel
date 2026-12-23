import type { ReactNode } from "react"
import Link from "next/link"
import { AlertTriangle, ArrowDownLeft, ArrowUpLeft, ChevronLeft, FlaskConical, Inbox, Info, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import { TONE_SOFT, TONE_SOLID, type StatusTone } from "./status"

/**
 * Gomexo kit — Direction B «بنكي» (.audit/reports/design-system-b.md).
 * White paper cards on the cool canvas, navy ink, one action blue, status
 * colour only for meaning. Server-safe: no hooks here (interactive pieces live
 * in ./chart, ./tabs, ./action-bar).
 */

export const cardBase = "rounded-2xl border border-border bg-card shadow-card"

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/** Standard app page (§4.2): max 90rem, bottom room for the mobile action bar. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative isolate mx-auto w-full max-w-[90rem] space-y-6 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8", className)}>{children}</div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  back,
  icon,
  hue = "slate",
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  eyebrow?: ReactNode
  back?: { href: string; label: string }
  /** Optional icon shown as a tinted tile next to the title. */
  icon?: ReactNode
  hue?: Hue
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-start gap-3.5">
        {icon ? (
          <span className={cn("mt-1 hidden sm:inline-flex", back || eyebrow ? "sm:mt-8" : "")}>
            <HueDot hue={hue} icon={icon} size="lg" />
          </span>
        ) : null}
        <div className="min-w-0">
          {back || eyebrow ? (
            <nav aria-label="رجوع" className="mb-2 flex items-center gap-1 text-meta text-muted-foreground max-sm:-mt-2 max-sm:mb-0">
              {back ? (
                <>
                  <Link href={back.href} className={cn("inline-flex items-center rounded-sm hover:text-foreground max-sm:min-h-11 max-sm:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11", focusRing)}>
                    {back.label}
                  </Link>
                  <ChevronLeft className="size-4 text-subtle-foreground" aria-hidden />
                </>
              ) : null}
              {eyebrow ? <span className="font-medium">{eyebrow}</span> : null}
            </nav>
          ) : null}
          <h1 className="font-display text-h1 font-bold text-foreground">{title}</h1>
          {description ? <p className="mt-1.5 max-w-[40rem] text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
  padded = true,
  id,
}: {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  bodyClassName?: string
  padded?: boolean
  id?: string
}) {
  return (
    <section id={id} className={cn(cardBase, className)} aria-label={typeof title === "string" ? title : undefined}>
      {title || actions ? (
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border px-5 py-3 sm:px-6">
          <div className="min-w-0">
            {title ? <h2 className="font-display text-base font-bold text-foreground">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-meta text-muted-foreground">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={cn(padded ? "p-5 sm:p-6" : "", bodyClassName)}>{children}</div>
    </section>
  )
}

export function Grid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid gap-4 lg:gap-5", className)}>{children}</div>
}

/** A small text link used in panel headers ("View all"). */
export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn("inline-flex min-h-11 items-center gap-0.5 rounded-sm text-sm font-semibold text-primary hover:text-primary-hover md:min-h-0", focusRing)}>
      {children}
      <ChevronLeft className="size-4" aria-hidden />
    </Link>
  )
}

/** Small section heading used between blocks ("Recent campaigns"). */
export function SectionTitle({ children, actions, className }: { children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h2 className="font-display text-h3 font-bold text-foreground">{children}</h2>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Icon tiles & KPIs                                                   */
/* ------------------------------------------------------------------ */

export type Hue = "coral" | "emerald" | "navy" | "magenta" | "plum" | "amber" | "slate" | "violet" | "blue" | "teal"

/** Hue names (legacy) → the §2.3 soft status tones. */
const HUE_TONE: Record<Hue, StatusTone> = {
  coral: "warning",
  amber: "warning",
  emerald: "success",
  navy: "info",
  blue: "info",
  violet: "info",
  plum: "info",
  teal: "live",
  magenta: "live",
  slate: "neutral",
}

/** Small tinted icon tile. */
export function HueDot({ hue, icon, size = "md" }: { hue: Hue; icon?: ReactNode; size?: "xs" | "sm" | "md" | "lg" }) {
  const s =
    size === "xs"
      ? "size-5 rounded-xs [&_svg]:size-3"
      : size === "sm"
        ? "size-6 rounded-md [&_svg]:size-3.5"
        : size === "lg"
          ? "size-11 rounded-lg [&_svg]:size-5"
          : "size-8 rounded-md [&_svg]:size-4"
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center", s, TONE_SOFT[HUE_TONE[hue]])}>
      {icon ?? <span className="size-1.5 rounded-full bg-current" />}
    </span>
  )
}

/** Delta chip: «+12%» with a direction arrow (forward = left in RTL). */
export function TrendChip({ value, direction, label }: { value: ReactNode; direction: "up" | "down" | "flat"; label?: string }) {
  const tone: StatusTone = direction === "up" ? "success" : direction === "down" ? "danger" : "neutral"
  const Icon = direction === "up" ? ArrowUpLeft : direction === "down" ? ArrowDownLeft : Minus
  return (
    <span className={cn("num inline-flex h-6 items-center gap-0.5 rounded-full px-2 text-xs font-semibold", TONE_SOFT[tone])} aria-label={label}>
      <Icon className="size-3.5" aria-hidden />
      {value}
    </span>
  )
}

export interface KpiItem {
  label: string
  value: ReactNode
  hue: Hue
  icon?: ReactNode
  trend?: { value: ReactNode; direction: "up" | "down" | "flat"; label?: string }
  hint?: ReactNode
  href?: string
}

function KpiBody({ label, value, hue, icon, trend, hint, href }: KpiItem) {
  return (
    <>
      <div className="flex items-center gap-2">
        {icon ? <HueDot hue={hue} icon={icon} size="sm" /> : null}
        <p className="min-w-0 text-meta leading-snug text-muted-foreground">{label}</p>
        {href ? <ChevronLeft className="ms-auto size-4 shrink-0 text-subtle-foreground" aria-hidden /> : null}
      </div>
      <p className="num mt-2 text-kpi font-semibold text-foreground">{value}</p>
      {trend || hint ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {trend ? <TrendChip {...trend} /> : null}
          {hint ? <span className="min-w-0 text-meta leading-snug text-subtle-foreground">{hint}</span> : null}
        </div>
      ) : null}
    </>
  )
}

/** A row of KPI cards (max 4 per row, §5.13). */
export function KpiStrip({ items, className }: { items: KpiItem[]; className?: string }) {
  return (
    <section aria-label="ملخص سريع" className={cn("grid grid-cols-2 gap-4 lg:grid-cols-4", className)}>
      {items.map((k) =>
        k.href ? (
          <Link
            key={k.label}
            href={k.href}
            className={cn(cardBase, "block min-w-0 p-5 transition-[box-shadow,border-color] duration-[var(--dur-2)] [@media(hover:hover)]:hover:border-border-strong [@media(hover:hover)]:hover:shadow-lg", focusRing)}
          >
            <KpiBody {...k} />
          </Link>
        ) : (
          <div key={k.label} className={cn(cardBase, "min-w-0 p-5")}>
            <KpiBody {...k} />
          </div>
        ),
      )}
    </section>
  )
}

/** Stand-alone KPI card. */
export function KpiCard(props: KpiItem) {
  if (props.href) {
    return (
      <Link href={props.href} className={cn(cardBase, "block min-w-0 p-5 transition-[box-shadow,border-color] [@media(hover:hover)]:hover:border-border-strong [@media(hover:hover)]:hover:shadow-lg", focusRing)}>
        <KpiBody {...props} />
      </Link>
    )
  }
  return (
    <div className={cn(cardBase, "min-w-0 p-5")}>
      <KpiBody {...props} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Promo card                                                          */
/* ------------------------------------------------------------------ */

/** Quiet highlight card: hairline border, a small tag and one action. */
export function PromoCard({
  badge = "جديد",
  title,
  text,
  cta,
  className,
}: {
  badge?: string
  title: ReactNode
  text?: ReactNode
  cta?: { href: string; label: string }
  className?: string
}) {
  return (
    <section className={cn(cardBase, "relative isolate flex flex-col overflow-hidden p-5", className)}>
      <div aria-hidden className="glow-pastel pointer-events-none absolute inset-0 -z-10" />
      <span className={cn("inline-flex h-7 w-fit items-center rounded-full px-2.5 text-xs font-semibold", TONE_SOFT.info)}>{badge}</span>
      <h2 className="mt-3 text-base font-semibold text-foreground">{title}</h2>
      {text ? <p className="mt-1.5 text-meta text-muted-foreground">{text}</p> : null}
      {cta ? (
        <Link
          href={cta.href}
          className={cn("mt-4 inline-flex h-11 w-fit items-center gap-1 rounded-lg border border-border-strong bg-card px-4 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-canvas", focusRing)}
        >
          {cta.label}
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      ) : null}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Activity feed                                                       */
/* ------------------------------------------------------------------ */

export interface ActivityItem {
  id: string
  tag?: { label: string; hue: "emerald" | "amber" | "magenta" | "navy" | "slate" }
  title: ReactNode
  time: ReactNode
  href?: string
  icon?: ReactNode
}

const DOTC: Record<string, string> = {
  emerald: TONE_SOLID.success,
  amber: TONE_SOLID.warning,
  magenta: TONE_SOLID.live,
  navy: TONE_SOLID.info,
  slate: TONE_SOLID.neutral,
}

export function ActivityFeed({ items, empty }: { items: ActivityItem[]; empty?: ReactNode }) {
  if (!items.length) return <>{empty ?? <p className="py-6 text-center text-sm text-muted-foreground">مفيش نشاط لسه.</p>}</>
  return (
    <ol className="relative">
      {items.map((a, i) => {
        const hue = a.tag?.hue ?? "slate"
        const body = (
          <div className="min-w-0 flex-1 pb-4">
            <p className="text-sm text-foreground [&_strong]:font-semibold">{a.title}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-meta text-muted-foreground">
              {a.tag ? <span className="font-medium">{a.tag.label}</span> : null}
              {a.tag ? <span aria-hidden>·</span> : null}
              <span>{a.time}</span>
            </p>
          </div>
        )
        return (
          <li key={a.id} className="relative flex gap-3">
            {i < items.length - 1 ? <span aria-hidden className="absolute start-[0.2188rem] top-4 h-[calc(100%-8px)] w-px bg-border" /> : null}
            <span aria-hidden className={cn("relative z-10 mt-2 size-2 shrink-0 rounded-full ring-[3px] ring-card", DOTC[hue])} />
            {a.href ? (
              <Link href={a.href} className={cn("min-w-0 flex-1 rounded-sm hover:[&_p:first-child]:underline", focusRing)}>
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        )
      })}
    </ol>
  )
}

/* ------------------------------------------------------------------ */
/* Status tags                                                         */
/* ------------------------------------------------------------------ */

/** Legacy tone names; `brand` = the teal «live» signal. */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "brand" | "live"

const toStatusTone = (t: Tone): StatusTone => (t === "brand" ? "live" : t)

/** Soft rounded status tag with an optional dot (same recipe as <Badge tone>). */
export function StatusPill({ label, tone, dot = false, className }: { label: ReactNode; tone: Tone; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold", TONE_SOFT[toStatusTone(tone)], className)}>
      {dot ? <span aria-hidden className="size-1.5 rounded-full bg-current" /> : null}
      {label}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */

/**
 * Flush table for use inside a padded <Panel>. With `rows` + `renderCard`, phones
 * get a card list (`md:hidden`) and the table shows from 768px up (§5.8).
 */
export function DataTable<T = unknown>({
  caption,
  head,
  children,
  className,
  rows,
  renderCard,
  dense = false,
}: {
  caption: string
  head: ReactNode[]
  children: ReactNode
  className?: string
  rows?: readonly T[]
  renderCard?: (row: T, index: number) => ReactNode
  /** Admin: 44px rows instead of 48px. */
  dense?: boolean
}) {
  const cards = rows && renderCard ? rows : null
  return (
    <>
      <div className={cn("-mx-5 -mt-5 overflow-x-auto sm:-mx-6 sm:-mt-6", cards && "hidden md:block", className)}>
        <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {head.map((h, i) => (
                <th
                  key={i}
                  scope="col"
                  className="sticky top-0 z-10 h-11 border-b border-border bg-muted/95 px-4 text-start text-xs font-semibold text-muted-foreground backdrop-blur first:ps-5 last:pe-5 sm:first:ps-6 sm:last:pe-6"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            className={cn(
              "[&_td]:border-b [&_td]:border-border [&_td]:px-4 [&_td]:align-middle [&_td:first-child]:ps-5 [&_td:last-child]:pe-5 sm:[&_td:first-child]:ps-6 sm:[&_td:last-child]:pe-6 [&_tr:last-child_td]:border-b-0 [&_tr]:transition-colors [&_tr:hover]:bg-canvas",
              dense ? "[&_td]:h-11 [&_td]:py-2" : "[&_td]:h-12 [&_td]:py-3",
            )}
          >
            {children}
          </tbody>
        </table>
      </div>
      {cards ? (
        <ul aria-label={caption} className="grid gap-3 md:hidden">
          {cards.map((r, i) => (
            <li key={i}>{renderCard!(r, i)}</li>
          ))}
        </ul>
      ) : null}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* States                                                              */
/* ------------------------------------------------------------------ */

/** Ghost statement lines for an empty-state preview («شكلها هيبقى كده»). */
export function GhostLines({ count = 3, label = "شكلها هيبقى كده" }: { count?: number; label?: string }) {
  return (
    <div aria-hidden className="mx-auto mb-6 w-full max-w-[24rem]">
      <p className="mb-2 text-meta text-subtle-foreground">{label}</p>
      <div className="divide-y divide-border rounded-lg border border-dashed border-border-strong bg-card text-start">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-3 rounded-full bg-muted" style={{ width: `${[62, 78, 48][i % 3]}%` }} />
              <div className="h-2.5 w-2/5 rounded-full bg-muted" />
            </div>
            <div className="h-3 w-8 rounded-full bg-accent" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Empty state (§5.12): an optional preview, an icon tile, what lives here, why it's empty, ONE action. */
export function EmptyState({
  title,
  description,
  action,
  icon,
  preview,
  className,
}: {
  title: string
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  /** `true` = 3 ghost statement lines; or your own preview node. */
  preview?: ReactNode | true
  className?: string
}) {
  return (
    <div className={cn("rounded-2xl border border-dashed border-border-strong bg-card p-6 text-center sm:p-10", className)}>
      {preview === true ? <GhostLines /> : preview ? <div className="mx-auto mb-6 max-w-[24rem]">{preview}</div> : null}
      <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-accent text-primary [&_svg]:size-6">{icon ?? <Inbox aria-hidden />}</span>
      <h3 className="mt-4 font-display text-h3 font-bold text-foreground">{title}</h3>
      {description ? <p className="mx-auto mt-1 max-w-[28rem] text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function ErrorState({ message, onRetry, supportHref }: { message: string; onRetry?: () => void; supportHref?: string }) {
  return (
    <div role="alert" className="flex flex-wrap items-start gap-3 rounded-lg bg-destructive-soft px-4 py-3 text-destructive-ink ring-1 ring-inset ring-destructive/20">
      <AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">حصلت مشكلة</p>
        <p>{message}</p>
        {supportHref ? (
          <Link href={supportHref} className="mt-1 inline-block font-semibold underline underline-offset-4">
            كلّمنا
          </Link>
        ) : null}
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className={cn("inline-flex h-11 items-center rounded-lg border border-destructive/30 bg-card px-4 text-sm font-semibold text-destructive-ink transition-colors hover:bg-destructive-soft md:h-10", focusRing)}
        >
          جرّب تاني
        </button>
      ) : null}
    </div>
  )
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-muted motion-reduce:animate-none", className)} />
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" role="status" aria-busy="true" aria-label="جاري التحميل">
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonBlock key={i} className="h-12 w-full" />
      ))}
    </div>
  )
}

export function Callout({ tone = "info", title, children, icon }: { tone?: "info" | "warning" | "success" | "danger" | "demo"; title?: ReactNode; children: ReactNode; icon?: ReactNode }) {
  const cls = TONE_SOFT[tone === "demo" ? "warning" : tone]
  const DefaultIcon = tone === "demo" ? FlaskConical : tone === "warning" || tone === "danger" ? AlertTriangle : Info
  return (
    <div role="note" className={cn("flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm", cls)}>
      <span aria-hidden className="mt-1 flex shrink-0 [&_svg]:size-4">{icon ?? <DefaultIcon />}</span>
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
    </div>
  )
}

/** Key/value grid for detail pages. */
export function DetailList({ items, cols = 2 }: { items: Array<[ReactNode, ReactNode]>; cols?: 2 | 3 | 4 }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4", cols === 2 ? "sm:grid-cols-2" : cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4")}>
      {items.map(([k, v], i) => (
        <div key={i} className="min-w-0">
          <dt className="text-meta text-muted-foreground">{k}</dt>
          <dd className="mt-1 break-words text-sm font-semibold text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Thin progress bar. Grows from the start (right in RTL). */
export function ProgressBar({ value, max = 100, label, tone = "brand" }: { value: number; max?: number; label?: string; tone?: "brand" | "navy" | "emerald" | "amber" | "danger" }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0))
  const bar = { brand: "bg-primary", navy: "bg-primary", emerald: "bg-success", amber: "bg-warning", danger: "bg-destructive" }[tone]
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full transition-[width] duration-[var(--dur-5)] motion-reduce:transition-none", bar)} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Numbered step pills (compact). For process trackers use <Tracker> (./tracker). */
export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm" aria-label="الخطوات">
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo"
        return (
          <li key={s} className="flex items-center gap-2" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={cn(
                "num flex size-7 items-center justify-center rounded-full text-xs font-semibold",
                state === "done" && "bg-success text-success-foreground",
                state === "current" && "bg-primary text-primary-foreground ring-4 ring-primary/15",
                state === "todo" && "border-2 border-border-strong bg-card text-muted-foreground",
              )}
            >
              {state === "done" ? "✓" : i + 1}
            </span>
            <span className={cn("font-semibold", state === "todo" ? "text-muted-foreground" : "text-foreground")}>{s}</span>
            {i < steps.length - 1 ? <span aria-hidden className={cn("mx-1 h-0.5 w-6 rounded-full", state === "done" ? "bg-success" : "bg-border-strong")} /> : null}
          </li>
        )
      })}
    </ol>
  )
}

export { TONE_SOFT, TONE_SOLID, type StatusTone } from "./status"
