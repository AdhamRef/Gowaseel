import type { ReactNode } from "react"
import Link from "next/link"
import { AlertTriangle, ArrowDownLeft, ArrowUpLeft, ChevronLeft, FlaskConical, Inbox, Info, Minus } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Gomexo design system — "workspace" (Clay-style).
 * Monochrome surfaces, warm hairlines, black primary actions and small pastel
 * icon tiles for colour. Pages are airy; tables are dense.
 * Server-safe: no hooks here (interactive pieces live in ./chart, ./tabs).
 */

export const cardBase = "rounded-2xl border border-border bg-card shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_1px_2px_rgba(0,0,0,0.3),0_12px_28px_-16px_rgba(0,0,0,0.55)]"

export const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-1 focus-visible:ring-offset-background"

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/**
 * Decorative texture layer (place inside a `relative` parent). A faded grid or
 * dot pattern plus optional soft pastel glow — "paper", never pattern.
 */
export function Backdrop({ variant = "grid", glow = true, className }: { variant?: "grid" | "dots" | "none"; glow?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}>
      {glow ? <div className="glow-pastel absolute inset-0" /> : null}
      {variant !== "none" ? <div className={cn("mask-radial-top absolute inset-0", variant === "grid" ? "bg-grid-lines" : "bg-dots")} /> : null}
    </div>
  )
}

/** Standard page: uses the full workspace width (capped only on ultra-wide screens). */
export function Page({ children, className, backdrop = true }: { children: ReactNode; className?: string; backdrop?: boolean }) {
  return (
    <div className="relative isolate">
      {backdrop ? <Backdrop className="bottom-auto h-[18.75rem]" /> : null}
      <div className={cn("mx-auto w-full max-w-[120rem] space-y-7 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8 2xl:px-12", className)}>{children}</div>
    </div>
  )
}

/** Full-bleed workspace page (tables): no max width, no padding. */
export function Workspace({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex min-h-[calc(100dvh-3rem)] flex-col lg:min-h-dvh", className)}>{children}</div>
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
  /** Optional icon shown as a pastel tile next to the title. */
  icon?: ReactNode
  hue?: Hue
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-start gap-3.5">
        {icon ? (
          <span className={cn("mt-0.5 hidden sm:inline-flex", back || eyebrow ? "sm:mt-7" : "")}>
            <span className="rounded-[0.875rem] bg-card p-1.5 shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.35),0_8px_20px_-10px_rgba(0,0,0,0.6)]">
              <HueDot hue={hue} icon={icon} size="lg" />
            </span>
          </span>
        ) : null}
        <div className="min-w-0">
        {back || eyebrow ? (
          <nav aria-label="المسار" className="mb-2 flex items-center gap-1 text-sm text-muted-foreground">
            {back ? (
              <>
                <Link href={back.href} className={cn("rounded-sm hover:text-foreground", focusRing)}>
                  {back.label}
                </Link>
                <ChevronLeft className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              </>
            ) : null}
            {eyebrow ? <span className="font-medium">{eyebrow}</span> : null}
          </nav>
        ) : null}
        <h1 className="text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-[1.875rem]">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-[0.9375rem] leading-7 text-muted-foreground">{description}</p> : null}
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
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border px-5 py-3">
          <div className="min-w-0">
            {title ? <h2 className="text-[0.9375rem] font-bold text-foreground">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-[0.8125rem] leading-5 text-muted-foreground">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={cn(padded ? "p-5" : "", bodyClassName)}>{children}</div>
    </section>
  )
}

export function Grid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid gap-5", className)}>{children}</div>
}

/** A small text link used in panel headers ("View all"). */
export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-0.5 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground", focusRing)}>
      {children}
      <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
    </Link>
  )
}

/** Small section heading used between blocks on airy pages ("Recent tables"). */
export function SectionTitle({ children, actions, className }: { children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h2 className="text-[1.0625rem] font-bold text-foreground">{children}</h2>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Icon tiles & KPIs                                                   */
/* ------------------------------------------------------------------ */

export type Hue = "coral" | "emerald" | "navy" | "magenta" | "plum" | "amber" | "slate" | "violet" | "blue" | "teal"

/** Pastel icon tiles — the main source of colour in the workspace. */
const TILE: Record<Hue, string> = {
  // Muted on purpose: navy/blue/teal families plus quiet semantic tones.
  coral: "bg-orange-500/10 text-orange-300 ring-1 ring-inset ring-orange-400/15",
  emerald: "bg-emerald-500/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/15",
  navy: "bg-white/[0.06] text-foreground/85 ring-1 ring-inset ring-white/[0.08]",
  violet: "bg-cta/15 text-link-ink ring-1 ring-inset ring-cta/25",
  blue: "bg-cta/15 text-link-ink ring-1 ring-inset ring-cta/25",
  teal: "bg-mint/10 text-mint-ink ring-1 ring-inset ring-mint/20",
  magenta: "bg-mint/10 text-mint-ink ring-1 ring-inset ring-mint/20",
  plum: "bg-white/[0.06] text-foreground/85 ring-1 ring-inset ring-white/[0.08]",
  amber: "bg-amber-500/10 text-amber-300 ring-1 ring-inset ring-amber-400/15",
  slate: "bg-white/[0.06] text-foreground/80 ring-1 ring-inset ring-white/[0.08]",
}

/** Small tinted icon tile. */
export function HueDot({ hue, icon, size = "md" }: { hue: Hue; icon?: ReactNode; size?: "xs" | "sm" | "md" | "lg" }) {
  const s =
    size === "xs"
      ? "h-5 w-5 rounded-[0.3125rem] [&_svg]:h-3 [&_svg]:w-3"
      : size === "sm"
      ? "h-6 w-6 rounded-md [&_svg]:h-3.5 [&_svg]:w-3.5"
      : size === "lg"
        ? "h-10 w-10 rounded-[0.625rem] [&_svg]:h-5 [&_svg]:w-5"
        : "h-8 w-8 rounded-lg [&_svg]:h-4 [&_svg]:w-4"
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center", s, TILE[hue])}>
      {icon ?? <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    </span>
  )
}

export function TrendChip({ value, direction, label }: { value: ReactNode; direction: "up" | "down" | "flat"; label?: string }) {
  const cls = direction === "up" ? "text-emerald-400" : direction === "down" ? "text-rose-400" : "text-muted-foreground"
  const Icon = direction === "up" ? ArrowUpLeft : direction === "down" ? ArrowDownLeft : Minus
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium tabular-nums", cls)} aria-label={label}>
      <Icon className="h-3 w-3" aria-hidden />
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

/** One bordered strip split into KPI cells. */
export function KpiStrip({ items, className }: { items: KpiItem[]; className?: string }) {
  return (
    <section aria-label="ملخص سريع" className={cn(cardBase, "grid grid-cols-2 gap-px overflow-hidden bg-border lg:grid-cols-4 [&>*]:bg-[linear-gradient(180deg,#111C3A,#0D1630)]", className)}>
      {items.map((k) => {
        const body = (
          <>
            <div className="flex items-center gap-2.5">
              <HueDot hue={k.hue} icon={k.icon} size="md" />
              <p className="truncate text-sm font-medium text-muted-foreground">{k.label}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <p className="text-[1.75rem] font-bold leading-none tracking-tight text-foreground tabular-nums">{k.value}</p>
              {k.trend ? <TrendChip {...k.trend} /> : null}
            </div>
            {k.hint ? <p className="mt-2 truncate text-[0.8125rem] text-muted-foreground">{k.hint}</p> : null}
          </>
        )
        return k.href ? (
          <Link key={k.label} href={k.href} className={cn("block min-w-0 p-5 transition-colors hover:bg-secondary hover:bg-none", focusRing)}>
            {body}
          </Link>
        ) : (
          <div key={k.label} className="min-w-0 p-5">
            {body}
          </div>
        )
      })}
    </section>
  )
}

/** Stand-alone KPI card (for grids of 2–3). */
export function KpiCard({ label, value, hue, icon, trend, hint }: KpiItem) {
  return (
    <div className={cn(cardBase, "card-sheen p-5")}>
      <div className="flex items-center gap-2.5">
        <HueDot hue={hue} icon={icon} size="md" />
        <p className="truncate text-sm font-medium text-muted-foreground">{label}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-baseline gap-2">
        <p className="text-[1.625rem] font-bold leading-none tracking-tight text-foreground tabular-nums">{value}</p>
        {trend ? <TrendChip {...trend} /> : null}
      </div>
      {hint ? <p className="mt-2 text-[0.8125rem] text-muted-foreground">{hint}</p> : null}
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
    <section className={cn(cardBase, "relative isolate flex flex-col overflow-hidden p-4", className)}>
      <div aria-hidden className="glow-pastel pointer-events-none absolute inset-0 -z-10 opacity-80" />
      <div aria-hidden className="bg-dots mask-radial-top pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <span className="w-fit rounded-full bg-cta/15 px-2 py-0.5 text-[0.6875rem] font-medium text-link-ink">{badge}</span>
      <h2 className="mt-3 text-[0.9375rem] font-semibold leading-snug text-foreground">{title}</h2>
      {text ? <p className="mt-1.5 text-[0.8125rem] leading-6 text-muted-foreground">{text}</p> : null}
      {cta ? (
        <Link href={cta.href} className={cn("mt-4 inline-flex h-8 w-fit items-center gap-1 rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-white/[0.06]", focusRing)}>
          {cta.label}
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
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
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  magenta: "bg-brand-magenta",
  navy: "bg-focus",
  slate: "bg-muted-foreground/50",
}

export function ActivityFeed({ items, empty }: { items: ActivityItem[]; empty?: ReactNode }) {
  if (!items.length) return <>{empty ?? <p className="py-6 text-center text-sm text-muted-foreground">مفيش نشاط لسه.</p>}</>
  return (
    <ol className="relative">
      {items.map((a, i) => {
        const hue = a.tag?.hue ?? "slate"
        const body = (
          <div className="min-w-0 flex-1 pb-4">
            <p className="text-[0.8125rem] leading-6 text-foreground/90 [&_strong]:font-medium [&_strong]:text-foreground">{a.title}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              {a.tag ? <span className="font-medium">{a.tag.label}</span> : null}
              {a.tag ? <span aria-hidden>·</span> : null}
              <span>{a.time}</span>
            </p>
          </div>
        )
        return (
          <li key={a.id} className="relative flex gap-3">
            {i < items.length - 1 ? <span aria-hidden className="absolute right-[0.2188rem] top-4 h-[calc(100%-8px)] w-px bg-border" /> : null}
            <span aria-hidden className={cn("relative z-10 mt-2 h-2 w-2 shrink-0 rounded-full ring-[3px] ring-card", DOTC[hue])} />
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

export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "brand"

const PILL: Record<Tone, string> = {
  neutral: "bg-white/[0.06] text-foreground/80 ring-1 ring-inset ring-white/[0.08]",
  info: "bg-cta/15 text-link-ink ring-1 ring-inset ring-cta/25",
  success: "bg-emerald-500/10 text-emerald-300 ring-1 ring-inset ring-emerald-500/25",
  warning: "bg-amber-500/10 text-amber-300 ring-1 ring-inset ring-amber-500/25",
  danger: "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/25",
  brand: "bg-mint/10 text-mint-ink ring-1 ring-inset ring-mint/25",
}

/** Soft rounded status tag with an optional dot. */
export function StatusPill({ label, tone, dot = false, className }: { label: ReactNode; tone: Tone; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex h-[1.375rem] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium leading-none", PILL[tone], className)}>
      {dot ? <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-80" /> : null}
      {label}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */

/** Flush table for use inside a padded <Panel>. */
export function DataTable({ caption, head, children, className }: { caption: string; head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn("-mx-5 -mt-5 overflow-x-auto", className)}>
      <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className="h-11 border-b border-border bg-muted px-3 text-start text-[0.8125rem] font-semibold text-muted-foreground first:pr-5 last:pl-5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-border [&_td]:px-3 [&_td]:py-3 [&_td]:align-middle [&_td:first-child]:pr-5 [&_td:last-child]:pl-5 [&_tr:last-child_td]:border-b-0 [&_tr]:transition-colors [&_tr:hover]:bg-muted">
          {children}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* States                                                              */
/* ------------------------------------------------------------------ */

export function EmptyState({ title, description, action, icon }: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="relative isolate flex flex-col items-center justify-center overflow-hidden px-6 py-14 text-center">
      <div aria-hidden className="bg-dots mask-radial pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-44 max-w-md" />
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_1px_2px_rgba(0,0,0,0.35),0_10px_24px_-10px_rgba(0,0,0,0.6)] [&_svg]:h-6 [&_svg]:w-6">{icon ?? <Inbox aria-hidden />}</span>
      <p className="text-base font-bold text-foreground">{title}</p>
      {description ? <p className="mt-1.5 max-w-md text-sm leading-7 text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-rose-500/30 bg-rose-500/[0.08] px-3.5 py-3 text-rose-100">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden />
      <div className="flex-1 text-[0.8125rem] leading-6">
        <p className="font-semibold">حصلت مشكلة</p>
        <p>{message}</p>
      </div>
      {onRetry ? (
        <button onClick={onRetry} className={cn("h-7 rounded-md border border-rose-500/30 bg-card px-2.5 text-[0.8125rem] font-medium text-rose-300 hover:bg-rose-500/15", focusRing)}>
          جرّب تاني
        </button>
      ) : null}
    </div>
  )
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-white/[0.06] motion-reduce:animate-none", className)} />
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="جاري التحميل">
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonBlock key={i} className="h-10 w-full" />
      ))}
    </div>
  )
}

export function Callout({ tone = "info", title, children, icon }: { tone?: "info" | "warning" | "success" | "danger" | "demo"; title?: ReactNode; children: ReactNode; icon?: ReactNode }) {
  const cls = {
    info: "border-cta/25 bg-cta/[0.08] text-link-ink",
    warning: "border-amber-500/25 bg-amber-500/10 text-amber-100",
    success: "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-100",
    danger: "border-rose-500/30 bg-rose-500/[0.08] text-rose-100",
    demo: "border-orange-500/25 bg-orange-500/[0.07] text-orange-100",
  }[tone]
  const DefaultIcon = tone === "demo" ? FlaskConical : tone === "warning" || tone === "danger" ? AlertTriangle : Info
  return (
    <div role="note" className={cn("flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[0.8125rem] leading-6", cls)}>
      {icon ?? <DefaultIcon className="mt-1 h-4 w-4 shrink-0 opacity-80" aria-hidden />}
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
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="mt-1 break-words text-sm font-medium text-foreground">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Thin progress bar. */
export function ProgressBar({ value, max = 100, label, tone = "brand" }: { value: number; max?: number; label?: string; tone?: "brand" | "navy" | "emerald" | "amber" | "danger" }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0))
  const bar = { brand: "bg-focus", navy: "bg-link", emerald: "bg-emerald-500", amber: "bg-amber-500", danger: "bg-rose-500" }[tone]
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label} className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
      <div className={cn("h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none", bar)} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Numbered steps (compact horizontal stepper). */
export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm" aria-label="الخطوات">
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo"
        return (
          <li key={s} className="flex items-center gap-2" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                state === "done" && "bg-emerald-500 text-white",
                state === "current" && "bg-cta text-white",
                state === "todo" && "border border-input bg-card text-muted-foreground",
              )}
            >
              {state === "done" ? "✓" : i + 1}
            </span>
            <span className={cn("font-medium", state === "todo" ? "text-muted-foreground" : "text-foreground")}>{s}</span>
            {i < steps.length - 1 ? <span aria-hidden className="mx-1 h-px w-6 bg-border" /> : null}
          </li>
        )
      })}
    </ol>
  )
}

