"use client"

import { Check } from "lucide-react"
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
 * Packages as the public pricing cards: a radio group where the picked one turns
 * into the blue stage. AI allowances are listed only when AI is actually on.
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
    <div role="radiogroup" aria-label={C.pickTitle} className="grid gap-4 xl:grid-cols-3">
      {packages.map((p) => {
        const on = p.key === selectedKey
        const rec = p.key === recommendedKey
        const clients = clientsOf(p, creditsPerRecord)
        const per = perClientMinor(p, creditsPerRecord)
        const soft = on ? "text-white/85" : "text-muted-foreground"
        return (
          <label
            key={p.key}
            className={cn(
              "group relative flex cursor-pointer flex-col rounded-3xl p-5 transition-shadow duration-[var(--dur-2)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:p-6",
              p.key === firstKey && "max-xl:order-first",
              on ? "plan-stage shadow-xl" : "border bg-card shadow-card [@media(hover:hover)]:hover:border-border-strong [@media(hover:hover)]:hover:shadow-lg",
            )}
          >
            <input type="radio" name="package" value={p.key} checked={on} onChange={() => onSelect(p.key)} className="sr-only" />
            <span className="flex min-h-7 items-center justify-between gap-2">
              <span className="font-display text-base font-bold">{p.name}</span>
              <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full", on ? "bg-white text-primary" : "border-2 border-input")}>
                {on ? <Check className="size-4" strokeWidth={3} /> : null}
              </span>
            </span>
            <span className="mt-4 flex items-start justify-between gap-4 xl:block">
              <span className="block">
                <span className="flex items-baseline gap-2">
                  <span className="num text-[2.5rem] font-bold leading-none">{formatNumber(clients)}</span>
                  <span className="font-semibold">{C.clientsUnit}</span>
                </span>
                {rec ? <span className={cn("mt-3 inline-flex h-7 w-fit items-center rounded-full px-3 text-xs font-bold", on ? "bg-white text-primary" : "bg-accent text-accent-foreground")}>{recommendedTag}</span> : null}
              </span>
              <span className={cn("block max-xl:text-end xl:mt-5 xl:border-t xl:pt-4", on ? "border-white/20" : "border-border")}>
                <span className="num block whitespace-nowrap text-h2 font-bold">{egp(p.priceMinor)}</span>
                {per !== null ? <span className={cn("mt-1 block text-meta", soft)}>{C.perClient(egp(per))}</span> : null}
                {aiAvailable && p.aiInsights ? (
                  <span className={cn("block text-meta", soft)}>
                    <span className="num">{formatNumber(p.aiInsights)}</span> {C.rows.messagesShort}
                  </span>
                ) : null}
              </span>
            </span>
            <span className="sr-only">{on ? C.chosen : C.choose}</span>
          </label>
        )
      })}
    </div>
  )
}
