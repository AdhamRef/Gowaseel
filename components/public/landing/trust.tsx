import { Check, Database, HelpCircle, Package, X } from "lucide-react"
import type { ReactNode } from "react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { CARD, MkHeading, MkSection, StepNumber } from "./ui"

function Block({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className={cn(CARD, "p-6")}>
      <h3 className="flex items-center gap-2.5 font-bold text-mk-ink">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mk-tint text-mk-plum [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
        {title}
      </h3>
      <div className="mt-3 text-[0.9375rem] leading-7 text-mk-body">{children}</div>
    </div>
  )
}

function List({ items, tone }: { items: readonly string[]; tone: "yes" | "no" }) {
  return (
    <ul className="space-y-2.5">
      {items.map((x) => (
        <li key={x} className="flex gap-2.5">
          {tone === "yes" ? (
            <Check className="mt-1.5 h-4 w-4 shrink-0 text-mk-plum" strokeWidth={3} aria-hidden />
          ) : (
            <X className="mt-1.5 h-4 w-4 shrink-0 text-mk-muted" strokeWidth={2.5} aria-hidden />
          )}
          <span>{x}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Objection handling for a first-time buyer: sources, gaps, deliverables,
 * what we rely on vs never promise, and the manual payment path. Every claim
 * is gated on a live capability.
 */
export function Trust({ caps }: { caps: PublicCapabilities }) {
  const t = HOME.trust
  const receive = [t.receive.items.companies, t.receive.items.tracking, ...(caps.export ? [t.receive.items.export] : []), ...(caps.ai ? [t.receive.items.ai] : [])]
  return (
    <MkSection id="trust" labelledBy="trust-title" tone="canvas" texture="grid">
      <MkHeading id="trust-title" eyebrow={t.eyebrow} title={t.headline} />

      <div className="grid gap-4 md:grid-cols-3">
        <Block icon={<Database />} title={t.sources.title}>
          {caps.sources.length ? t.sources.body(caps.sources.join(" و")) : t.sources.fallback}
        </Block>
        <Block icon={<HelpCircle />} title={t.missing.title}>
          {t.missing.body}
        </Block>
        <Block icon={<Package />} title={t.receive.title}>
          <List items={receive} tone="yes" />
        </Block>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className={cn(CARD, "p-6")}>
          <h3 className="font-bold text-mk-ink">{t.rely.title}</h3>
          <div className="mt-4 text-[0.9375rem] leading-7 text-mk-body">
            <List items={t.rely.items} tone="yes" />
          </div>
        </div>
        <div className="rounded-mk-card border border-dashed border-mk-line bg-white/60 p-6">
          <h3 className="font-bold text-mk-ink">{t.noPromise.title}</h3>
          <div className="mt-4 text-[0.9375rem] leading-7 text-mk-body">
            <List items={t.noPromise.items} tone="no" />
          </div>
        </div>
      </div>

      {caps.checkout ? (
        <div className={cn(CARD, "mt-4 p-6 sm:p-8")}>
          <h3 className="font-bold text-mk-ink">{t.payment.title}</h3>
          <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            {t.payment.steps.map((step, i) => (
              <li key={step} className="flex items-start gap-3 lg:flex-col">
                <StepNumber n={i + 1} className="h-7 w-7 text-xs" />
                <span className="text-[0.9375rem] leading-7 text-mk-ink">{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 border-t border-mk-line pt-4 text-sm leading-7 text-mk-muted">{t.payment.note}</p>
        </div>
      ) : null}
    </MkSection>
  )
}
