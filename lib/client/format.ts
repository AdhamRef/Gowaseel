/** Display helpers (Arabic, Egypt). Safe for client and server. */
import { ERRORS } from "@/content/copy/errors"

export function formatEgp(minor: number) {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(minor / 100)} ج.م`
}

export function formatNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n)
}

export function formatDate(d: string | Date | null | undefined, withTime = true) {
  if (!d) return "—"
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(new Date(d))
}

export const JOB_STATUS: Record<string, { label: string; tone: Tone }> = {
  QUEUED: { label: "في الطابور", tone: "neutral" },
  RUNNING: { label: "شغال", tone: "info" },
  PARTIAL: { label: "خلصت بعدد أقل", tone: "warning" },
  COMPLETED: { label: "اكتمل", tone: "success" },
  FAILED: { label: "فشل", tone: "danger" },
  CANCELLED: { label: "اتلغى", tone: "neutral" },
}

export const ORDER_STATUS: Record<string, { label: string; tone: Tone }> = {
  AWAITING_TRANSFER: { label: "مستني التحويل", tone: "neutral" },
  PENDING_REVIEW: { label: "تحت المراجعة", tone: "info" },
  NEEDS_INFO: { label: "محتاجين معلومات إضافية", tone: "warning" },
  APPROVED: { label: "اتفعّل", tone: "success" },
  REJECTED: { label: "اترفض", tone: "danger" },
  EXPIRED: { label: "انتهت صلاحيته", tone: "neutral" },
  CANCELLED: { label: "اتلغى", tone: "neutral" },
}

export const TX_TYPE: Record<string, string> = {
  PURCHASE: "باقة اتفعلت",
  COURSE_GRANT: "رصيد الكورس",
  TRIAL_GRANT: "رصيد تجريبي",
  RESERVE: "حجز لحملة",
  CAPTURE: "خصم العملاء اللي وصلوك",
  RELEASE: "رجوع الرصيد اللي ماتستخدمش",
  REFUND: "استرداد",
  ADMIN_ADJUSTMENT: "تعديل من الإدارة",
  UNLOCK: "فتح بيانات عميل",
}

/** Job notices (SearchJob.errorCode) — single source: content/copy/errors. */
export const ERROR_CODE_AR: Record<string, string> = {
  INSUFFICIENT_COVERAGE: ERRORS.INSUFFICIENT_COVERAGE,
  BUDGET_EXCEEDED: "وقفنا عند الحد المسموح — دول العملاء اللي اتجمعوا، وبتدفع عليهم بس",
  PROVIDER_ERROR: ERRORS.PROVIDER_ERROR,
  PROVIDER_BUSY: ERRORS.PROVIDER_BUSY,
  FILTERS_TOO_STRICT: ERRORS.FILTERS_TOO_STRICT,
  WORKER_ERROR: ERRORS.WORKER_ERROR,
  WORKER_TIMEOUT: ERRORS.WORKER_TIMEOUT,
  CANCELLED_BY_USER: ERRORS.CANCELLED_BY_USER,
  CANCELLED_BY_ADMIN: ERRORS.CANCELLED_BY_ADMIN,
}

export type Tone = "neutral" | "info" | "success" | "warning" | "danger"

export const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-800 border-slate-300",
  info: "bg-brand-navy/5 text-brand-navy border-brand-navy/20",
  success: "bg-emerald-50 text-emerald-900 border-emerald-300",
  warning: "bg-amber-50 text-amber-900 border-amber-300",
  danger: "bg-red-50 text-red-900 border-red-300",
}
