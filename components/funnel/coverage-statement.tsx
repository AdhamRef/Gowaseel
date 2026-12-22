"use client"

import { useEffect, useState } from "react"
import { Info, SearchX } from "lucide-react"
import { Guilloche } from "@/components/brand/guilloche"
import { StatementLine, type Channel } from "@/components/kit/statement"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { PLAN } from "@/content/copy"
import { cn } from "@/lib/utils"

/** Mirrors server/plans/coverage.ts CoverageEstimate (samples are masked on the server). */
export interface Coverage {
  demo: boolean
  level: "none" | "low" | "medium" | "high"
  band: { min: number; labelAr: string }
  governorateCount: number | null
  scope: { typesLabel: string; areaLabel: string; governorateKey: string; cityKey: string | null }
  methodLabelAr: string
  sourceLabelAr: string
  asOf: string | null
  samples: { name: string; type: string | null; area: string; phoneMasked: string | null; hasWebsite: boolean; rating: number | null; source: string; collectedAt: string }[]
  suggestedPackageKey: string | null
  messageAr: string
}

const C = PLAN.reveal.coverage
const num = (n: number) => new Intl.NumberFormat("en-US").format(n)
export const dayMonth = (iso: string | null) => (iso ? new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(new Date(iso)) : null)

/** One-time count-up (800ms, ease-out). Reduced motion → the final number at once. */
function useCountUp(target: number, ms = 800) {
  const [n, setN] = useState(target)
  useEffect(() => {
    if (target <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(target)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    setN(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return n
}

function Shell({ title, meta, badge, children }: { title: string; meta?: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby="coverage-title" className="overflow-hidden rounded-xl border bg-card shadow-card">
      <header className="relative isolate overflow-hidden border-b bg-canvas px-5 py-4 sm:px-6">
        <Guilloche variant="wave" className="absolute inset-0 -z-10 size-full text-primary/[0.09]" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="coverage-title" className="font-display text-base font-bold text-foreground">
              {title}
            </h2>
            {meta ? <p className="mt-0.5 truncate text-meta text-muted-foreground">{meta}</p> : null}
          </div>
          {badge}
        </div>
      </header>
      {children}
    </section>
  )
}

/**
 * «كشف تقديري» (Direction B plan-reveal signature): the honest supply estimate
 * BEFORE the ask — a floor band with «تقدير» always visible, how it was counted,
 * its source and date, then 3 server-masked sample records as statement lines
 * with a lock. Demo data is labelled as demo, never as supply. Low/zero
 * coverage says so plainly and steers to the smallest package.
 */
export function CoverageStatement({ coverage, state }: { coverage: Coverage | null; state: "loading" | "ready" | "failed" }) {
  if (state === "loading" || (state === "ready" && !coverage)) {
    return (
      <Shell title={C.title} badge={<Badge tone="info">{C.estimate}</Badge>}>
        <div className="space-y-3 px-5 py-5 sm:px-6" aria-busy="true">
          <p className="sr-only" aria-live="polite">
            {C.loading}
          </p>
          <Skeleton delayed className="h-12 w-40" />
          <Skeleton delayed className="h-3.5 w-3/5" />
          <Skeleton delayed className="mt-4 h-2 w-full rounded-full" />
          <Skeleton delayed className="h-3.5 w-4/5" />
        </div>
        <ul className="divide-y border-t" aria-hidden>
          {[0, 1, 2].map((i) => (
            <li key={i} className="space-y-2 px-5 py-3.5">
              <Skeleton delayed className="h-3.5 w-2/5" />
              <Skeleton delayed className="h-3 w-1/4" />
            </li>
          ))}
        </ul>
      </Shell>
    )
  }
  if (state === "failed" || !coverage) {
    return (
      <Shell title={C.title} badge={<Badge tone="info">{C.estimate}</Badge>}>
        <p className="flex items-start gap-2 px-5 py-5 text-sm text-muted-foreground sm:px-6">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {C.failed}
        </p>
      </Shell>
    )
  }
  return <Ready c={coverage} />
}

function Ready({ c }: { c: Coverage }) {
  const strong = !c.demo && (c.level === "medium" || c.level === "high")
  const shown = useCountUp(strong ? c.band.min : 0)
  const asOf = dayMonth(c.asOf)
  const meta = C.lead(c.scope.typesLabel, c.scope.areaLabel)
  const gov = c.governorateCount && c.scope.cityKey && c.governorateCount > c.band.min ? c.governorateCount : null

  return (
    <Shell title={C.title} meta={meta} badge={c.demo ? <Badge tone="warning">{C.demoBadge}</Badge> : <Badge tone="info">{C.estimate}</Badge>}>
      <div className="px-5 py-5 sm:px-6">
        {strong ? (
          <>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-sm font-semibold text-muted-foreground">{C.atLeast}</span>
              <bdi dir="ltr" className="num text-price font-bold text-foreground">
                +{num(shown)}
              </bdi>
              <span className="text-lg font-semibold text-foreground">{C.unit}</span>
            </p>
            <p className="mt-2 text-meta text-muted-foreground">{C.more}</p>
            {gov ? <p className="mt-2 text-meta text-muted-foreground">{C.govLine(num(gov), c.scope.areaLabel.split("، ").pop() ?? "")}</p> : null}
          </>
        ) : (
          <div className="flex items-start gap-3">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", c.demo ? "bg-warning-soft text-warning-ink" : "bg-accent text-primary")}>
              <SearchX className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-base font-semibold text-foreground">{c.demo ? C.demoTitle : c.level === "low" ? C.lowTitle : C.noneTitle}</p>
              {!c.demo && c.level === "low" ? <p className="mt-0.5 text-meta font-medium text-foreground">{c.band.labelAr}</p> : null}
              <p className="mt-1 text-sm text-muted-foreground">{c.demo ? C.demoNote : c.messageAr}</p>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 text-meta">
          <span className="inline-flex h-7 items-center gap-1 rounded-md bg-muted px-2 font-medium text-muted-foreground">
            {C.source}: {c.demo ? C.demoBadge : c.sourceLabelAr}
          </span>
          {asOf ? <span className="inline-flex h-7 items-center rounded-md bg-muted px-2 font-medium text-muted-foreground">{C.asOf(asOf)}</span> : null}
        </div>
        {!c.demo ? <p className="mt-3 text-meta text-muted-foreground">{c.methodLabelAr}</p> : null}
      </div>

      {c.samples.length ? (
        <div className="border-t">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-5 pt-4 sm:px-6">
            <h3 className="text-sm font-semibold text-foreground">{C.samplesTitle}</h3>
            <p className="text-meta text-muted-foreground">{c.demo ? C.demoNote : C.samplesMeta}</p>
          </div>
          <ul className="mt-1 divide-y">
            {c.samples.slice(0, 3).map((s, i) => {
              const channels: Channel[] = [...(s.phoneMasked ? (["phone"] as const) : []), ...(s.hasWebsite ? (["website"] as const) : [])]
              return (
                <StatementLine
                  key={`${s.name}-${i}`}
                  // Already masked on the server (never the full name or number in the page).
                  name={s.name}
                  sub={[s.type, s.area].filter(Boolean).join(" · ")}
                  source={s.source}
                  date={dayMonth(s.collectedAt)}
                  phone={s.phoneMasked ?? undefined}
                  channels={channels}
                  locked
                  lockedLabel={C.locked}
                  animateIndex={i}
                  className="sm:px-6"
                />
              )
            })}
          </ul>
        </div>
      ) : null}
    </Shell>
  )
}
