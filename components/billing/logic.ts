/**
 * WP4 pure helpers for the confirm-and-pay and waiting screens. No JSX, no
 * fetches, so tests and both client components share one truth.
 */
import type { TrackerState } from "@/components/kit/tracker"

export interface PickablePackage {
  key: string
  priceMinor: number
  credits: number
}

/**
 * Which package is pre-selected, and which one wears the «بننصح بيها» tab.
 * Order: the visitor's own pick (`?package=`), the plan's saved package, the
 * one that covers a campaign shortfall, the site's highlighted plan, then the
 * middle-priced one. Never the most expensive by default (unless it's the only
 * fit or the visitor picked it).
 */
export function pickPackages(
  list: PickablePackage[],
  opts: { requested?: string | null; planKey?: string | null; fitKey?: string | null; highlightedKey?: string | null },
): { selectedKey: string | null; recommendedKey: string | null } {
  if (!list.length) return { selectedKey: null, recommendedKey: null }
  const has = (k: string | null | undefined): k is string => !!k && list.some((p) => p.key === k)
  const byPrice = [...list].sort((a, b) => a.priceMinor - b.priceMinor)
  const middle = byPrice.length >= 3 ? byPrice[Math.floor((byPrice.length - 1) / 2)].key : byPrice[0].key
  const suggested = has(opts.fitKey) ? opts.fitKey : has(opts.highlightedKey) ? opts.highlightedKey : middle
  const own = has(opts.requested) ? opts.requested : has(opts.planKey) ? opts.planKey : null
  // The visitor already chose: don't recommend a different package over their choice (a campaign's real need still shows).
  const recommendedKey = own && own !== suggested && !has(opts.fitKey) ? null : suggested
  return { selectedKey: own ?? suggested, recommendedKey }
}

/** How many clients a package delivers («عميل»), given the cost of one record. */
export function clientsOf(p: Pick<PickablePackage, "credits">, creditsPerRecord: number): number {
  return Math.floor(p.credits / Math.max(1, creditsPerRecord))
}

/** Price of one client in minor units (rounded to whole piasters), null when the package has no clients. */
export function perClientMinor(p: PickablePackage, creditsPerRecord: number): number | null {
  const n = clientsOf(p, creditsPerRecord)
  return n > 0 ? Math.round(p.priceMinor / n) : null
}

/** «799 جنيه» — whole pounds without decimals, piasters kept when present. */
export function egp(minor: number): string {
  const cents = minor % 100 !== 0
  return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 }).format(minor / 100)} جنيه`
}

/** Egyptian wallet for reading aloud and typing: `010 1234 5678`. Masked or odd values are returned as is. */
export function groupWallet(raw: string | null | undefined): string {
  const s = String(raw ?? "").trim()
  if (!/^[+\d\s-]+$/.test(s)) return s
  let d = s.replace(/\D/g, "")
  if (d.startsWith("20") && d.length === 12) d = `0${d.slice(2)}`
  if (d.length === 11) return `${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7)}`
  return s
}

/** Digits only (what the copy button puts on the clipboard). */
export function walletDigits(raw: string | null | undefined): string {
  return String(raw ?? "").replace(/[^\d]/g, "")
}

/** Owner-set review window → «45 دقيقة» / «ساعتين» / «3 ساعات». */
export function reviewWindowLabel(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null
  if (minutes < 60) return `${minutes} دقيقة`
  const h = Math.round((minutes / 60) * 10) / 10
  if (h === 1) return "ساعة"
  if (h === 2) return "ساعتين"
  if (h <= 10 && Number.isInteger(h)) return `${h} ساعات`
  return `${h} ساعة`
}

/** Transfer tracker state per order status: ① حوّل ② ارفع الصورة ③ بنراجع ونشغّل. */
export function trackerStates(status: string): [TrackerState, TrackerState, TrackerState] {
  switch (status) {
    case "APPROVED":
      return ["done", "done", "done"]
    case "PENDING_REVIEW":
      return ["done", "done", "current"]
    case "NEEDS_INFO":
    case "REJECTED":
      return ["done", "current", "todo"]
    default:
      return ["current", "todo", "todo"]
  }
}

/** A plan that was already paid for cannot take a second order (the server answers 409). */
export function planAlreadyPaid(status: string | null | undefined): boolean {
  return status === "PAID" || status === "GENERATING" || status === "COMPLETED"
}

const TX_LABEL: Record<string, string> = {
  PURCHASE: "باقة اتفعلت",
  COURSE_GRANT: "رصيد الكورس",
  TRIAL_GRANT: "رصيد تجريبي",
  RESERVE: "حجز لحملة",
  CAPTURE: "خصم اللي وصلك",
  RELEASE: "رجوع الرصيد اللي ماتستخدمش",
  REFUND: "استرداد",
  ADMIN_ADJUSTMENT: "تعديل من الإدارة",
  UNLOCK: "فتح بيانات عميل",
}
const TX_UNIT: Record<string, string> = { LEAD: "عملاء", AI_INSIGHT: "رسايل أولى", DEEP_RESEARCH: "قراية مواقع" }

/** Ledger row title: what happened and which balance moved. Rows without a unit are client balance. */
export function ledgerLabel(type: string, unit: string | null | undefined): string {
  const label = TX_LABEL[type] ?? type
  if (type === "UNLOCK") return label
  return `${label} · ${TX_UNIT[unit ?? "LEAD"] ?? TX_UNIT.LEAD}`
}

/** The plan line shown above the packages: «مطاعم وكافيهات · الجيزة». */
export function planLine(presentation: { categories?: { label: string }[]; area?: string } | null | undefined): string | null {
  if (!presentation) return null
  const types = (presentation.categories ?? []).map((c) => c.label).filter(Boolean)
  const t = types.length <= 1 ? types.join("") : `${types.slice(0, -1).join("، ")} و${types[types.length - 1]}`
  const parts = [t, presentation.area ?? ""].filter((x) => x.trim())
  return parts.length ? parts.join(" · ") : null
}
