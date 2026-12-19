import { Check, Database, X } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { CARD, MkHeading, MkSection } from "./ui"

/**
 * The ONE full explanation of what a buyer gets and what Gomexo never
 * promises, plus where the data comes from. Commercial terms (charging,
 * expiry, payment) live in the facts strip and the pricing note — not here.
 * Every claim is gated on a live capability.
 */
export function Trust({ caps }: { caps: PublicCapabilities }) {
  const t = HOME.limits
  const g = t.get.items
  const get = [g.companies, g.contacts, g.tracking, ...(caps.export ? [g.export] : []), ...(caps.ai ? [g.ai] : [])]
  return (
    <MkSection id="trust" labelledBy="trust-title" tone="canvas" texture="grid">
      <MkHeading id="trust-title" eyebrow={t.eyebrow} title={t.headline} />
      <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-2">
        <div data-reveal className={cn(CARD, "gw-hover-lift p-6")}>
          <h3 className="font-bold text-mk-ink">{t.get.title}</h3>
          <ul className="mt-4 space-y-3 text-[0.9375rem] leading-7 text-mk-ink">
            {get.map((x) => (
              <li key={x} className="flex gap-2.5">
                <Check className="mt-1.5 h-4 w-4 shrink-0 text-mk-plum" strokeWidth={3} aria-hidden />
                <span>{x}</span>
              </li>
            ))}
          </ul>
        </div>
        <div data-reveal style={{ ["--reveal-i" as string]: 1 }} className="gw-hover-lift rounded-mk-card border border-dashed border-mk-line bg-white/70 p-6">
          <h3 className="font-bold text-mk-ink">{t.noPromise.title}</h3>
          <ul className="mt-4 space-y-3 text-[0.9375rem] leading-7 text-mk-body">
            {t.noPromise.items.map((x) => (
              <li key={x} className="flex gap-2.5">
                <X className="mt-1.5 h-4 w-4 shrink-0 text-mk-muted" strokeWidth={2.5} aria-hidden />
                <span>{x}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mx-auto mt-6 flex max-w-3xl items-start justify-center gap-2 text-center text-sm leading-6 text-mk-muted">
        <Database className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {caps.sources.length ? t.source(caps.sources.join(" و")) : t.sourceFallback}
      </p>
    </MkSection>
  )
}
