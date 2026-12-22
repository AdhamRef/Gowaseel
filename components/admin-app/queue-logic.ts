/**
 * Pure logic for the admin console (no JSX, no fetch), so the money decisions
 * around «صندوق التحويلات» can be tested on their own.
 */
import type { StatusTone } from "@/components/kit/status"
import { formatEgp } from "@/lib/client/format"

/* ------------------------------ wait age ------------------------------ */

export type WaitLevel = "ok" | "warn" | "late"

/** The level comes from the API (it follows the review window), never from a second rule here. */
export const WAIT_TONE: Record<WaitLevel, StatusTone> = { ok: "neutral", warn: "warning", late: "danger" }

/** Arabic counted noun: 1, 2, 3–10, then 11+. */
export function counted(n: number, one: string, two: string, few: string, many: string) {
  if (n === 1) return one
  if (n === 2) return two
  if (n >= 3 && n <= 10) return `${n} ${few}`
  return `${n} ${many}`
}

/** «35 دقيقة»، «ساعة و 10 د»، «3 أيام». */
export function ageText(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes))
  if (m < 1) return "لسه دلوقتي"
  if (m < 60) return counted(m, "دقيقة", "دقيقتين", "دقايق", "دقيقة")
  const h = Math.floor(m / 60)
  if (h < 24) {
    const rest = m % 60
    const hours = counted(h, "ساعة", "ساعتين", "ساعات", "ساعة")
    return rest > 0 && h < 6 ? `${hours} و ${rest} د` : hours
  }
  return counted(Math.floor(h / 24), "يوم", "يومين", "أيام", "يوم")
}

/** Order statuses as the owner reads them (the customer-facing words say «بنراجع» / «محتاجين منك»). */
export const ADMIN_ORDER_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  AWAITING_TRANSFER: { label: "مستني التحويل", tone: "neutral" },
  PENDING_REVIEW: { label: "مستني مراجعتك", tone: "warning" },
  NEEDS_INFO: { label: "مستنيين رد العميل", tone: "info" },
  APPROVED: { label: "اتقبل", tone: "success" },
  REJECTED: { label: "مرفوض", tone: "danger" },
  EXPIRED: { label: "انتهى", tone: "neutral" },
  CANCELLED: { label: "اتلغى", tone: "neutral" },
}

export function adminOrderStatus(status: string) {
  return ADMIN_ORDER_STATUS[status] ?? { label: "حالة غير معروفة", tone: "neutral" as const }
}

/* ------------------------------ approval ------------------------------ */

export const CHECKLIST = [
  { key: "checkedWalletHistory", label: "شفت التحويل بنفسي في سجل محفظة فودافون كاش أو رسالة SMS الرسمية" },
  { key: "amountMatches", label: "المبلغ اللي وصل مطابق للمطلوب بالظبط" },
  { key: "destinationMatches", label: "التحويل وصل على رقم المحفظة المسجّل في الطلب" },
  { key: "senderOrReferenceChecked", label: "راجعت رقم المُرسل أو رقم العملية مع السجل" },
  { key: "notPreviouslyUsed", label: "التحويل ده ما اتحسبش على طلب تاني" },
] as const

export type ChecklistKey = (typeof CHECKLIST)[number]["key"]
export type Checklist = Record<ChecklistKey, boolean>

export const EMPTY_CHECKLIST: Checklist = {
  checkedWalletHistory: false,
  amountMatches: false,
  destinationMatches: false,
  senderOrReferenceChecked: false,
  notPreviouslyUsed: false,
}

export interface ApproveDraft {
  checklist: Checklist
  /** «المبلغ مطابق» was pressed: the server compares against the order's own amount. */
  matched: boolean
  /** Typed amount in piastres when it was entered by hand; null when empty or invalid. */
  typedMinor: number | null
  externalReference: string
  note: string
}

/** Confirming the amount answers only the amount question; the other four stay for the owner. */
export function markAmountMatched(draft: ApproveDraft): ApproveDraft {
  return { ...draft, matched: true, typedMinor: null, checklist: { ...draft.checklist, amountMatches: true } }
}

export function remainingChecks(c: Checklist) {
  return CHECKLIST.filter((i) => c[i.key] !== true).length
}

export function approveErrors(draft: ApproveDraft, expectedMinor: number): { amount?: string; checklist?: string } {
  const errs: { amount?: string; checklist?: string } = {}
  if (!draft.matched) {
    if (draft.typedMinor === null) errs.amount = "اضغط «المبلغ مطابق»، أو اكتب المبلغ اللي وصل فعلًا."
    else if (draft.typedMinor !== expectedMinor)
      errs.amount = `المبلغ ده (${formatEgp(draft.typedMinor)}) مش مطابق للمطلوب (${formatEgp(expectedMinor)}). ما توافقش: اطلب معلومات أو ارفض.`
  }
  const left = remainingChecks(draft.checklist)
  if (left > 0) errs.checklist = `فاضل ${counted(left, "بند واحد", "بندين", "بنود", "بند")} لازم تأكدهم قبل الموافقة.`
  return errs
}

/** Sends the checklist exactly as ticked, so the server's own check stays meaningful. */
export function approvePayload(draft: ApproveDraft) {
  return {
    ...(draft.matched ? { useExpectedAmount: true as const } : { verifiedAmountMinor: draft.typedMinor }),
    verifiedExternalReference: draft.externalReference.trim() || undefined,
    note: draft.note.trim() || undefined,
    checklist: { ...draft.checklist },
  }
}

export const PAYMENTS_HREF = "/admin/payments"
export const orderHref = (id: string) => `${PAYMENTS_HREF}/${id}`

/** Where to go after a decision: the oldest order still waiting, or back to the empty inbox. */
export function afterDecisionHref(nextId: string | null | undefined, currentId: string) {
  return nextId && nextId !== currentId ? orderHref(nextId) : PAYMENTS_HREF
}

/* --------------------------- preset reasons --------------------------- */

const PRESET = {
  amount: "المبلغ اللي وصل مختلف عن مبلغ الطلب. حوّل الفرق أو كلّمنا.",
  reference: "مش لاقيين تحويل بالرقم ده. ارفع صورة فيها رقم العملية.",
  unclear: "الصورة مش واضحة. ارفع سكرين شوت لرسالة التأكيد كاملة.",
  used: "التحويل ده اتستخدم في طلب تاني قبل كده.",
} as const

export interface PresetReason {
  label: string
  text: string
}

export const INFO_PRESETS: PresetReason[] = [
  { label: "المبلغ مختلف", text: PRESET.amount },
  { label: "رقم العملية مش موجود", text: PRESET.reference },
  { label: "الصورة مش واضحة", text: PRESET.unclear },
]
export const REJECT_PRESETS: PresetReason[] = [...INFO_PRESETS, { label: "اتستخدم قبل كده", text: PRESET.used }]

const ALL_PRESET_TEXTS: string[] = Object.values(PRESET)

/** Swaps one preset for another, but never throws away words the owner typed. */
export function applyPreset(current: string, preset: string): string {
  const c = current.trim()
  if (!c || ALL_PRESET_TEXTS.includes(c)) return preset
  if (c.includes(preset)) return current
  return `${c}\n${preset}`
}

/* ------------------------------ overview ------------------------------ */

/** A one-bar chart says nothing: show it only once two months have revenue. */
export function hasEnoughMonths(series: Array<{ value: number }> | null | undefined) {
  return (series ?? []).filter((m) => m.value > 0).length >= 2
}

/* ---------------------------- funnel range ---------------------------- */

export type RangePreset = "7" | "30" | "90" | "custom"

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Inclusive range ending today: «آخر 7 أيام» = today and the 6 days before it. */
export function presetRange(days: number, today = new Date()) {
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1))
  return { from: ymd(from), to: ymd(today) }
}

/* ------------------------------ support ------------------------------- */

export interface SupportConfig {
  businessWhatsapp: string
  supportHoursAr: string
  reviewWindowMinutes: number | null
  alertEmails: string[]
  alertWhatsapp: string
}

const PHONE = /^\+?[\d\s-]{8,20}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function splitEmails(text: string) {
  return [...new Set(text.split(/[\s,;،]+/).map((s) => s.trim()).filter(Boolean))]
}

/** Mirrors the server schema; every field may stay empty. */
export function supportErrors(d: SupportConfig): Partial<Record<keyof SupportConfig, string>> {
  const e: Partial<Record<keyof SupportConfig, string>> = {}
  if (d.businessWhatsapp && !PHONE.test(d.businessWhatsapp)) e.businessWhatsapp = "اكتب رقم صحيح، زي 01xxxxxxxxx."
  if (d.alertWhatsapp && !PHONE.test(d.alertWhatsapp)) e.alertWhatsapp = "اكتب رقم صحيح، زي 01xxxxxxxxx."
  if (d.supportHoursAr.length > 160) e.supportHoursAr = "خليها أقصر من 160 حرف."
  if (d.reviewWindowMinutes !== null && (!Number.isInteger(d.reviewWindowMinutes) || d.reviewWindowMinutes < 5 || d.reviewWindowMinutes > 10080))
    e.reviewWindowMinutes = "من 5 دقايق لحد 10080 دقيقة (أسبوع)."
  const bad = d.alertEmails.find((m) => !EMAIL.test(m))
  if (bad) e.alertEmails = `الإيميل ده مش مكتوب صح: ${bad}`
  else if (d.alertEmails.length > 10) e.alertEmails = "أقصى حاجة 10 إيميلات."
  return e
}
