import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * The app's bold panel: the public site's blue stage, carrying ONE message and
 * ONE white button, with a white paper card beside it. At most one per screen.
 */
export function Stage({ children, visual, className, labelledBy, live }: { children: ReactNode; /** White card shown beside the text. */ visual?: ReactNode; className?: string; labelledBy?: string; live?: boolean }) {
  return (
    <section aria-labelledby={labelledBy} aria-live={live ? "polite" : undefined} className={cn("app-stage relative isolate overflow-hidden rounded-3xl p-5 shadow-md sm:p-8", className)}>
      <span aria-hidden className="hero-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <div className={cn("grid items-center gap-6", visual && "lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-10")}>
        <div className="min-w-0">{children}</div>
        {visual ? <div className="min-w-0">{visual}</div> : null}
      </div>
    </section>
  )
}

/** White paper on the stage: resets the colours so normal app content sits on it. */
export function StageCard({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div role={label ? "group" : undefined} aria-label={label} className={cn("rounded-2xl bg-card p-4 text-card-foreground shadow-xl [--ring:#1748c4] sm:p-5", className)}>
      {children}
    </div>
  )
}

/** The stage's one action (add to a `size="lg"` Button). */
export const stageButton = "border-transparent bg-white text-primary shadow-lg hover:bg-accent hover:text-primary focus-visible:outline-white"
/** A quiet text link on the stage. */
export const stageLink = "inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-white underline decoration-white/50 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"

/** A number on the stage: «30 عميل وصلك». */
export function StageStat({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <div className="min-w-0">
      <dd className="num text-h1 font-bold leading-none text-white">{value}</dd>
      <dt className="mt-1.5 text-meta text-white/85">{label}</dt>
    </div>
  )
}
