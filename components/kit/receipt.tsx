import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Receipt (Direction B motif 4): perforated top edge, dotted leaders, a total.
 * Pricing, payment summary, plan reveal. Never animated (prices are visible at
 * first paint, in print and for crawlers). `featured` = the recommended plan:
 * raised, 2px primary ring, 3px security stripe and a tab label.
 */
export function Receipt({
  title,
  tag,
  featured = false,
  children,
  footer,
  className,
}: {
  /** «إيصال · الباقة الأساسية» */
  title: ReactNode
  /** Tab on top of a featured receipt, e.g. «الأنسب لأول حملة». */
  tag?: ReactNode
  featured?: boolean
  children: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <div className={cn("relative", tag && "pt-4", className)}>
      {tag ? (
        <span className="absolute start-5 top-0 z-10 inline-flex h-7 items-center rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm">{tag}</span>
      ) : null}
      <section className={cn("rounded-xl bg-card p-6 text-card-foreground sm:p-7", featured ? "security-stripe shadow-raised" : "perforated border shadow-card")}>
        <h3 className="text-meta font-semibold text-muted-foreground">{title}</h3>
        <dl className="mt-4 space-y-2.5">{children}</dl>
        {footer ? <div className="mt-6">{footer}</div> : null}
      </section>
    </div>
  )
}

/** One receipt line: label ······ value. */
export function ReceiptRow({ label, value, muted = false, className }: { label: ReactNode; value: ReactNode; muted?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-baseline text-sm", className)}>
      <dt className={cn("shrink-0", muted ? "text-muted-foreground" : "text-foreground")}>{label}</dt>
      <span aria-hidden className="leader" />
      <dd className={cn("num shrink-0 font-semibold", muted ? "text-muted-foreground" : "text-foreground")}>{value}</dd>
    </div>
  )
}

/** The total: dashed rule above, the amount in `text-price`. */
export function ReceiptTotal({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return (
    // dt/dd sit directly in the group: a <dl> allows only one wrapper level (and no <p>).
    <div className="mt-4 flex flex-wrap items-end justify-between gap-x-3 border-t border-dashed border-border-strong pt-4">
      <dt className="pb-1.5 text-sm font-semibold text-foreground">{label}</dt>
      <dd className="num text-price font-bold text-foreground">{value}</dd>
      {note ? <dd className="mt-1 w-full text-meta text-muted-foreground">{note}</dd> : null}
    </div>
  )
}
