/**
 * Status recipes and the ONE product status mapping (design-system-b §2.3).
 * Pure (no JSX), so server code, tests and client components can all use it.
 */
export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger" | "live"

/** Soft: pills, callouts, icon tiles. */
export const TONE_SOFT: Record<StatusTone, string> = {
  neutral: "bg-muted text-muted-foreground ring-1 ring-inset ring-border",
  info: "bg-info-soft text-info-ink ring-1 ring-inset ring-primary/15",
  success: "bg-success-soft text-success-ink ring-1 ring-inset ring-success/20",
  warning: "bg-warning-soft text-warning-ink ring-1 ring-inset ring-warning/25",
  danger: "bg-destructive-soft text-destructive-ink ring-1 ring-inset ring-destructive/20",
  live: "bg-teal-soft text-teal-ink ring-1 ring-inset ring-teal/25",
}

/** Solid: dots, bars. */
export const TONE_SOLID: Record<StatusTone, string> = {
  neutral: "bg-subtle-foreground",
  info: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  live: "bg-teal",
}

/** Prisma PaymentOrderStatus (the spec's PENDING_PAYMENT is AWAITING_TRANSFER here). */
export type OrderStatus = "AWAITING_TRANSFER" | "PENDING_REVIEW" | "NEEDS_INFO" | "APPROVED" | "REJECTED" | "EXPIRED" | "CANCELLED"
/** Prisma SearchJobStatus. */
export type JobStatus = "QUEUED" | "RUNNING" | "PARTIAL" | "COMPLETED" | "FAILED" | "CANCELLED"
export type LeadStatus = "جديد" | "اتواصلت" | "مهتم" | "مش مهتم"

export const ORDER_STATUS: Record<OrderStatus, { tone: StatusTone; label: string }> = {
  AWAITING_TRANSFER: { tone: "neutral", label: "مستني التحويل" },
  PENDING_REVIEW: { tone: "warning", label: "بنراجع التحويل" },
  NEEDS_INFO: { tone: "warning", label: "محتاجين منك حاجة" },
  APPROVED: { tone: "success", label: "اتقبل" },
  REJECTED: { tone: "danger", label: "مرفوض" },
  EXPIRED: { tone: "neutral", label: "انتهى" },
  CANCELLED: { tone: "neutral", label: "اتلغى" },
}

export const JOB_STATUS: Record<JobStatus, { tone: StatusTone; label: string }> = {
  QUEUED: { tone: "neutral", label: "في الدور" },
  RUNNING: { tone: "live", label: "شغالة" },
  PARTIAL: { tone: "warning", label: "خلصت بعدد أقل" },
  COMPLETED: { tone: "success", label: "خلصت" },
  FAILED: { tone: "danger", label: "وقفت" },
  CANCELLED: { tone: "neutral", label: "اتلغت" },
}

export const LEAD_STATUS: Record<LeadStatus, StatusTone> = {
  جديد: "info",
  اتواصلت: "warning",
  مهتم: "success",
  "مش مهتم": "neutral",
}

/** Tone for any known status key; unknown keys read as neutral. */
export function statusTone(status: string | null | undefined): StatusTone {
  if (!status) return "neutral"
  if (status in JOB_STATUS) return JOB_STATUS[status as JobStatus].tone
  if (status in ORDER_STATUS) return ORDER_STATUS[status as OrderStatus].tone
  if (status === "PENDING_PAYMENT") return "neutral"
  if (status in LEAD_STATUS) return LEAD_STATUS[status as LeadStatus]
  return "neutral"
}

/** Admin payment wait-age chip: neutral < 30 min, warning 30–120, danger > 120. */
export function waitTone(minutes: number): StatusTone {
  if (minutes > 120) return "danger"
  if (minutes >= 30) return "warning"
  return "neutral"
}
