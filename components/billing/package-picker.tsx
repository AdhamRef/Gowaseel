"use client"

import { Check } from "lucide-react"
import { Receipt, ReceiptRow } from "@/components/kit/receipt"
import { formatNumber } from "@/lib/client/format"
import { PAYMENT } from "@/content/copy"
import { cn } from "@/lib/utils"
import { clientsOf, egp, perClientMinor } from "./logic"

const C = PAYMENT.checkout

export interface CheckoutPackage {
  key: string
  name: string
  priceMinor: number
  credits: number
  aiInsights: number
  deepResearch: number
}

/**
 * Packages as receipts (design-system-b §1.3): a radio group, the recommended
 * one wears its tab, and only the selected one is raised, with a filled radio
 * and a primary ring. AI allowances are listed only when AI is actually on.
 */
export function PackagePicker({
  packages,
  selectedKey,
  firstKey,
  recommendedKey,
  recommendedTag,
  creditsPerRecord,
  aiAvailable,
  onSelect,
}: {
  packages: CheckoutPackage[]
  selectedKey: string
  /** Shown first on phones: the package the visitor arrived with (doesn't move when they switch). */
  firstKey: string | null
  recommendedKey: string | null
  recommendedTag: string
  creditsPerRecord: number
  aiAvailable: boolean
  onSelect: (key: string) => void
}) {
  return (
    <div role="radiogroup" aria-label={C.pickTitle} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {packages.map((p) => {
        const on = p.key === selectedKey
        const rec = p.key === recommendedKey
        const clients = clientsOf(p, creditsPerRecord)
        const per = perClientMinor(p, creditsPerRecord)
        return (
          <label key={p.key} className={cn("group relative block cursor-pointer rounded-xl", p.key === firstKey && "max-sm:order-first", !rec && recommendedKey && "pt-4 max-sm:pt-0")}>
            <input type="radio" name="package" value={p.key} checked={on} onChange={() => onSelect(p.key)} className="peer sr-only" />
            <Receipt
              featured={on}
              tag={rec ? recommendedTag : undefined}
              title={C.receiptTitle(p.name)}
              className={cn(
                "h-full rounded-xl transition-shadow duration-[var(--dur-1)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring [&>section]:h-full",
                on && "[&>section]:ring-2 [&>section]:ring-primary",
                !on && "[&>section]:hover:border-border-strong",
              )}
              footer={
                <span
                  className={cn(
                    "flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors duration-[var(--dur-1)]",
                    on ? "bg-accent text-accent-foreground" : "border border-border-strong text-foreground group-hover:bg-canvas",
                  )}
                >
                  <span aria-hidden className={cn("flex size-5 items-center justify-center rounded-full", on ? "bg-primary text-primary-foreground" : "border-2 border-input")}>
                    {on ? <Check className="size-3.5" strokeWidth={3} /> : null}
                  </span>
                  {on ? C.chosen : C.choose}
                </span>
              }
            >
              <ReceiptRow label={C.rows.clients} value={formatNumber(clients)} />
              {per !== null ? <ReceiptRow label={C.rows.perClient} value={egp(per)} muted /> : null}
              {aiAvailable && p.aiInsights ? <ReceiptRow label={C.rows.messagesShort} value={formatNumber(p.aiInsights)} muted /> : null}
              <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-dashed border-border-strong pt-4">
                <dt className="text-sm font-semibold text-foreground">{C.total}</dt>
                <dd className="num whitespace-nowrap text-h2 font-bold text-foreground">{egp(p.priceMinor)}</dd>
              </div>
            </Receipt>
          </label>
        )
      })}
    </div>
  )
}
