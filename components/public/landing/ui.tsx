import type { ReactNode } from "react"
import { FlaskConical } from "lucide-react"
import { GLOSSARY } from "@/content/copy"
import { cn } from "@/lib/utils"

/** Mandatory label on every illustrative example (honest-claims checklist). */
export function ExampleBadge({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[0.6875rem] font-bold text-amber-900", className)}>
      <FlaskConical className="h-3 w-3" aria-hidden /> {children ?? GLOSSARY.example.ar}
    </span>
  )
}

/**
 * Marketing V2 primitives (white canvas, deep plum, pink accents). Server-safe.
 * One primary (solid plum) action per view; everything else is secondary.
 */
export const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-cta font-bold text-white shadow-[0_1px_2px_rgba(16,24,39,0.1),0_8px_18px_-10px_rgba(59,103,214,0.55)] transition-colors hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link/60 focus-visible:ring-offset-2"
export const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-mk-line bg-white font-bold text-mk-ink transition-colors hover:border-mk-plum/25 hover:bg-mk-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50"
export const CARD = "rounded-mk-card border border-mk-line bg-white shadow-mk-card"

/** Decorative background layer (grid or dots) with soft, masked edges. */
export function Texture({ kind = "grid", mask = "top", className }: { kind?: "grid" | "dots" | "grid-light"; mask?: "top" | "center" | "edges"; className?: string }) {
  return <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10", `mk-${kind}`, `mk-mask-${mask}`, className)} />
}

/** Icon in a soft tinted tile (section items, highlights, legends). */
export function IconTile({ children, size = "md", tone = "brand", className }: { children: ReactNode; size?: "sm" | "md" | "lg"; tone?: "brand" | "accent" | "ink"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
        size === "sm" ? "h-8 w-8 [&_svg]:h-4 [&_svg]:w-4" : size === "lg" ? "h-12 w-12 rounded-2xl [&_svg]:h-6 [&_svg]:w-6" : "h-10 w-10 [&_svg]:h-5 [&_svg]:w-5",
        tone === "brand" && "bg-mk-plum/10 text-mk-plum ring-mk-plum/15",
        tone === "accent" && "bg-mk-tint text-mk-pink-ink ring-mk-pink/20",
        tone === "ink" && "bg-mk-ink/5 text-mk-ink ring-mk-ink/10",
        className,
      )}
    >
      {children}
    </span>
  )
}

export function MkSection({
  id,
  labelledBy,
  tone = "white",
  texture,
  className,
  children,
}: {
  id?: string
  labelledBy: string
  tone?: "white" | "canvas"
  /** Optional background texture (masked at the edges). */
  texture?: "grid" | "dots"
  className?: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("gw-cv relative isolate scroll-mt-20 overflow-hidden px-4 py-16 sm:px-6 lg:px-8 lg:py-24", tone === "canvas" ? "bg-mk-canvas" : "bg-white", className)}
    >
      {texture ? <Texture kind={texture} mask="edges" className="opacity-80" /> : null}
      <div className="mx-auto max-w-6xl">{children}</div>
    </section>
  )
}

export function MkHeading({ id, eyebrow, title, lead, align = "center" }: { id: string; eyebrow?: string; title: ReactNode; lead?: ReactNode; align?: "center" | "start" }) {
  return (
    <div data-reveal className={align === "center" ? "mx-auto mb-10 max-w-3xl text-center sm:mb-14" : "mb-8 max-w-3xl"}>
      {eyebrow ? (
        <p className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-mk-plum/15 bg-white px-3 py-1 text-xs font-bold text-mk-plum shadow-sm sm:text-sm">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-mk-pink" /> {eyebrow}
        </p>
      ) : null}
      <h2 id={id} className="text-balance text-[1.75rem] font-extrabold leading-[1.4] text-mk-ink sm:text-4xl sm:leading-[1.35] lg:text-[2.5rem]">
        {title}
      </h2>
      {lead ? <p className="mt-4 text-base leading-8 text-mk-body sm:text-lg sm:leading-9">{lead}</p> : null}
    </div>
  )
}

/** Numbered marker shared by the step journey and the lead anatomy callouts. */
export function StepNumber({ n, className }: { n: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mk-plum text-sm font-bold text-white tabular-nums", className)}>
      {n.toLocaleString("en-US")}
    </span>
  )
}
