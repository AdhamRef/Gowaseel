import { PRICING } from "@/content/copy"
import { formatNumber } from "@/lib/client/format"

export type LibraryLevel = "NONE" | "BASIC" | "FULL"

export interface PublicPackage {
  key: string
  name: string
  priceMinor: number
  credits: number
  aiInsights: number
  deepResearch: number
  exportAllowed: boolean
  /** Plan perks (optional: older callers and tests pass plain packages). */
  tagline?: string | null
  featured?: boolean
  libraryAccess?: LibraryLevel
  replacementGuarantee?: boolean
  prioritySupport?: boolean
  /** Live launch offer only (expired offers are already dropped on the server). */
  offer?: { compareAtCredits: number; endsAt: string | null } | null
}

export interface PlanLine {
  kind: "leads" | "ai" | "research" | "inherit" | "basic" | "library" | "replacement" | "extra" | "priority"
  text: string
  /** Second line under the text (library description). */
  sub?: string
  /** «بدل ٥٠٠» — the struck-through old quantity. */
  was?: string
}

const RANK: Record<LibraryLevel, number> = { NONE: 0, BASIC: 1, FULL: 2 }
const lib = (p: PublicPackage): LibraryLevel => p.libraryAccess ?? "NONE"

export const companiesOf = (p: PublicPackage, creditsPerRecord: number) => Math.floor(p.credits / Math.max(1, creditsPerRecord))

/** «٠٫٨٠» — price per company in EGP, from live price and quantity. */
export function perLeadPrice(p: PublicPackage, creditsPerRecord: number): string {
  const n = companiesOf(p, creditsPerRecord)
  if (!n) return "—"
  return new Intl.NumberFormat("ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(p.priceMinor / 100 / n)
}

/**
 * The lines on one plan card. Quantities are listed on every plan; perks are
 * listed once — a higher plan says «كل مميزات <الباقة اللي قبلها>» and then
 * only what it adds. Every line comes from the package's own fields, so
 * editing a package in /admin/packages changes the card.
 */
export function planLines(packages: PublicPackage[], idx: number, creditsPerRecord: number, libraryCount: number | null = null): PlanLine[] {
  const p = packages[idx]
  const prev = idx > 0 ? packages[idx - 1] : null
  const out: PlanLine[] = []
  const companies = formatNumber(companiesOf(p, creditsPerRecord))

  // Offer: the card renders «<text> بدل <s>was</s>»; `text` alone stays a full sentence for screen readers.
  if (p.offer) out.push({ kind: "leads", text: PRICING.plan.leadsOffer(companies, formatNumber(Math.floor(p.offer.compareAtCredits / Math.max(1, creditsPerRecord)))), was: formatNumber(Math.floor(p.offer.compareAtCredits / Math.max(1, creditsPerRecord))) })
  else out.push({ kind: "leads", text: PRICING.plan.leads(companies) })
  if (p.aiInsights > 0) out.push({ kind: "ai", text: PRICING.units.ai(formatNumber(p.aiInsights)) })
  if (p.deepResearch > 0) out.push({ kind: "research", text: PRICING.units.research(formatNumber(p.deepResearch)) })

  if (prev) {
    out.push({ kind: "inherit", text: PRICING.plan.everything(prev.name) })
  } else {
    for (const b of PRICING.plan.basics) {
      if (b === PRICING.plan.exportBasic && !p.exportAllowed) continue
      out.push({ kind: "basic", text: b })
    }
  }

  const level = lib(p)
  if (level !== "NONE" && (!prev || RANK[level] > RANK[lib(prev)])) {
    const copy = level === "FULL" ? PRICING.plan.libraryFull : PRICING.plan.libraryBasic
    const size = libraryCount && libraryCount >= 100 ? ` ${PRICING.plan.librarySize(formatNumber(libraryCount))}.` : ""
    out.push({ kind: "library", text: copy.title, sub: copy.body + size })
  }
  if (p.replacementGuarantee && !prev?.replacementGuarantee) out.push({ kind: "replacement", text: PRICING.plan.replacement })
  for (const e of PRICING.plan.extras[p.key] ?? []) out.push({ kind: "extra", text: e })
  if (p.prioritySupport && !prev?.prioritySupport) out.push({ kind: "priority", text: PRICING.plan.priority })
  return out
}
