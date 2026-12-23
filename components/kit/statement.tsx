import type { CSSProperties, ReactNode } from "react"
import { Globe, Lock, MapPin, MessageCircle, Phone } from "lucide-react"
import { Guilloche } from "@/components/brand/guilloche"
import { Badge } from "@/components/ui/badge"
import { maskName, maskPhone } from "@/lib/mask"
import { cn } from "@/lib/utils"

/**
 * The statement (Direction B motif 2): every client is a line with a source and
 * a date, like a transaction. Used by the hero demo, the plan-reveal samples and
 * campaign lists. Server-safe.
 *
 * Masking: pass `masked` and the line shows `maskName(name)` / `maskPhone(phone)`.
 * For real records, mask on the server (lib/mask.ts) before the data reaches a
 * client component, so the full value never ships to the browser.
 */

export function StatementCard({
  title,
  meta,
  reference,
  footer,
  children,
  className,
}: {
  /** «كشف عملاء · مطاعم · الجيزة» */
  title: ReactNode
  meta?: ReactNode
  /** Masked reference, e.g. `#GMX-•••4821` (lib/mask.ts maskRef). */
  reference?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-card", className)}>
      <header className="relative isolate overflow-hidden border-b bg-canvas px-5 py-3">
        <Guilloche variant="wave" className="absolute inset-0 -z-10 size-full text-primary/[0.09]" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-snug text-foreground">{title}</h3>
            {meta ? <p className="mt-0.5 text-meta text-muted-foreground">{meta}</p> : null}
          </div>
          {reference ? (
            <bdi dir="ltr" className="num shrink-0 pt-0.5 text-xs font-medium text-subtle-foreground">
              {reference}
            </bdi>
          ) : null}
        </div>
      </header>
      <ul className="divide-y divide-border">{children}</ul>
      {footer ? <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-border-strong bg-canvas px-5 py-3 text-sm">{footer}</footer> : null}
    </section>
  )
}

export type Channel = "phone" | "whatsapp" | "website" | "maps"
const CHANNEL: Record<Channel, { icon: typeof Phone; label: string }> = {
  phone: { icon: Phone, label: "تليفون" },
  whatsapp: { icon: MessageCircle, label: "واتساب" },
  website: { icon: Globe, label: "موقع" },
  maps: { icon: MapPin, label: "خريطة" },
}

export function StatementLine({
  name,
  sub,
  source,
  date,
  channels = [],
  credit = "+1",
  phone,
  masked = false,
  locked = false,
  lockedLabel = "هيتفتح بعد الدفع",
  animateIndex,
  className,
}: {
  name: string
  /** type · area */
  sub?: ReactNode
  /** «Google Maps» */
  source?: ReactNode
  /** «18 ديسمبر» */
  date?: ReactNode
  channels?: Channel[]
  credit?: ReactNode
  phone?: string
  masked?: boolean
  locked?: boolean
  lockedLabel?: string
  /** Row index for the one-time «arriving» animation (stagger 90ms). Omit for no animation. */
  animateIndex?: number
  className?: string
}) {
  const shownName = masked ? maskName(name) : name
  const shownPhone = phone ? (masked ? maskPhone(phone) : phone) : null
  return (
    <li
      className={cn("px-5 py-3.5", animateIndex !== undefined && "gw-row-in", className)}
      style={animateIndex !== undefined ? ({ "--row-i": animateIndex } as CSSProperties) : undefined}
    >
      <div className="flex items-baseline">
        <p className="min-w-0 truncate text-sm font-semibold text-foreground">{shownName}</p>
        <span aria-hidden className="leader" />
        <span className="num shrink-0 text-sm font-semibold text-success-ink">{credit}</span>
      </div>
      {sub ? <p className="mt-0.5 truncate text-meta text-muted-foreground">{sub}</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {source || date ? (
          <span className="inline-flex h-6 items-center gap-1 rounded-md bg-muted px-2 text-xs font-medium text-muted-foreground">
            {source}
            {source && date ? <span aria-hidden>·</span> : null}
            {date}
          </span>
        ) : null}
        {shownPhone ? (
          <bdi dir="ltr" className="num text-xs font-medium text-foreground">
            {shownPhone}
          </bdi>
        ) : null}
        {channels.length ? (
          <span className="inline-flex items-center gap-1.5 text-subtle-foreground">
            {channels.map((c) => {
              const C = CHANNEL[c]
              return <C.icon key={c} className="size-4" strokeWidth={1.75} aria-label={C.label} role="img" />
            })}
          </span>
        ) : null}
        {locked ? (
          <Badge tone="locked" className="ms-auto">
            <Lock aria-hidden />
            {lockedLabel}
          </Badge>
        ) : null}
      </div>
    </li>
  )
}

/** Ghost line (dashed placeholder) for previews that fill as the user chooses. */
export function StatementGhostLine({ label }: { label?: ReactNode }) {
  return (
    <li className="px-5 py-3.5" aria-hidden={label ? undefined : true}>
      <div className="flex items-baseline gap-2">
        {label ? <p className="text-sm text-subtle-foreground">{label}</p> : <span className="h-3 w-2/5 rounded-full bg-muted" />}
        <span aria-hidden className="leader" />
        <span className="h-3 w-6 rounded-full bg-muted" />
      </div>
      <span aria-hidden className="mt-2 block h-2.5 w-1/4 rounded-full bg-muted" />
    </li>
  )
}
