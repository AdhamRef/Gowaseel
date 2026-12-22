import type { ReactNode } from "react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { JOB_STATUS, ORDER_STATUS, statusTone, type JobStatus, type OrderStatus } from "./status"

/** Order status chip (one mapping: ./status.ts). */
export function OrderStatusBadge({ status, label, className }: { status: OrderStatus; label?: ReactNode; className?: string }) {
  const s = ORDER_STATUS[status]
  return (
    <Badge tone={s.tone} dot className={className}>
      {label ?? s.label}
    </Badge>
  )
}

/** Campaign/job status chip. RUNNING carries the teal live dot. */
export function JobStatusBadge({ status, label, className }: { status: JobStatus; label?: ReactNode; className?: string }) {
  const s = JOB_STATUS[status]
  return (
    <Badge tone={s.tone} className={className}>
      {status === "RUNNING" ? <LiveDot /> : <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {label ?? s.label}
    </Badge>
  )
}

/** Any status key → chip (unknown keys read as neutral). */
export function StatusBadge({ status, children, className }: { status: string; children: ReactNode; className?: string }) {
  return (
    <Badge tone={statusTone(status)} dot className={className}>
      {children}
    </Badge>
  )
}

/**
 * The teal live dot: the ONLY infinite animation in the app. Render it only
 * while the state lasts (RUNNING campaign, PENDING_REVIEW payment).
 */
export function LiveDot({ className, label }: { className?: string; label?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span className="live-ping absolute inset-0 rounded-full bg-teal opacity-70" />
      <span className="relative inline-flex size-2 rounded-full bg-teal" />
    </span>
  )
}
