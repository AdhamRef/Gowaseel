import type { ReactNode } from "react"
import { GLOSSARY } from "@/content/copy"
import { cn } from "@/components/public/cn"

/**
 * Marketing primitives — Direction B «بنكي» (.audit/reports/design-system-b.md).
 * Full-bleed bands that alternate `bg-background` / `bg-canvas` (no inset rounded
 * panels), `container-page` gutters, one primary action per view. Tokens only.
 * Server-safe.
 */

/**
 * The quiet «مثال توضيحي» caption under an illustrative mock (honest-claims checklist).
 * Replaces the old amber pill: one caption per mock, never a badge stack.
 */
export function ExampleNote({ children, className }: { children?: ReactNode; className?: string }) {
  return <p className={cn("text-meta text-subtle-foreground", className)}>{children ?? `${GLOSSARY.example.ar} — مش بيانات حقيقية`}</p>
}

/** Legacy name (funnel preview still imports it): a small neutral chip, no amber. */
export function ExampleBadge({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-7 items-center rounded-full bg-muted px-2.5 text-xs font-medium text-muted-foreground ring-1 ring-inset ring-border", className)}>
      {children ?? GLOSSARY.example.ar}
    </span>
  )
}

/** The ONE primary action (solid blue, lit top edge). Used as a class string on <Link>/<a>. */
export const BTN_PRIMARY =
  "inline-flex cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary font-semibold text-primary-foreground shadow-[var(--shadow-primary)] " +
  "transition-[background-color,box-shadow,transform] duration-[var(--dur-1)] ease-[var(--ease-out)] hover:bg-primary-hover active:translate-y-px active:bg-primary-press " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
/** Secondary action (outline on paper). */
export const BTN_SECONDARY =
  "inline-flex cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border-strong bg-card font-semibold text-foreground shadow-xs " +
  "transition-[background-color,border-color] duration-[var(--dur-1)] hover:border-input hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/** A paper card (hairline, layered ink shadow). */
export const CARD = "rounded-xl border bg-card text-card-foreground shadow-card"

/** Icon in a soft accent tile. */
export function IconTile({ children, size = "md", className }: { children: ReactNode; size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg bg-accent text-primary",
        size === "sm" ? "size-8 [&_svg]:size-4" : size === "lg" ? "size-12 rounded-xl [&_svg]:size-6" : "size-10 [&_svg]:size-5",
        className,
      )}
    >
      {children}
    </span>
  )
}

/**
 * A full-bleed marketing band. `tone` alternates paper (`background`) and the
 * blue-grey `canvas`. Standard rhythm 64/96px; `breathe` (pricing, final) 80/128px on top.
 * Never `content-visibility` (anchor targets must measure right) and never reveal on
 * pricing/FAQ/final (reveal.tsx NO_REVEAL_SCOPES).
 */
export function MkSection({
  id,
  labelledBy,
  tone = "background",
  breathe = false,
  className,
  innerClassName,
  children,
}: {
  id?: string
  labelledBy: string
  tone?: "background" | "canvas"
  breathe?: boolean
  className?: string
  innerClassName?: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "relative isolate scroll-mt-20",
        tone === "canvas" ? "bg-canvas" : "bg-background",
        breathe ? "pb-16 pt-20 md:pb-24 md:pt-32" : "py-16 md:py-24",
        className,
      )}
    >
      <div className={cn("container-page", innerClassName)}>{children}</div>
    </section>
  )
}

/** Section heading: optional eyebrow, H2 (`text-h1` display), optional lead. */
export function MkHeading({
  id,
  eyebrow,
  title,
  lead,
  align = "center",
  reveal = true,
  className,
}: {
  id: string
  eyebrow?: string
  title: ReactNode
  lead?: ReactNode
  align?: "center" | "start"
  /** Off inside pricing/FAQ/final (they never animate in). */
  reveal?: boolean
  className?: string
}) {
  return (
    <div data-reveal={reveal ? "" : undefined} className={cn(align === "center" ? "mx-auto max-w-[44rem] text-center" : "max-w-[44rem]", className)}>
      {eyebrow ? (
        <p className={cn("mb-3 flex items-center gap-2 text-meta font-semibold text-primary", align === "center" && "justify-center")}>
          <span aria-hidden className="h-px w-6 bg-primary/40" />
          {eyebrow}
        </p>
      ) : null}
      <h2 id={id} className="font-display text-h1 font-bold text-foreground">
        {title}
      </h2>
      {lead ? <p className={cn("mt-4 text-lead text-muted-foreground", align === "center" && "mx-auto max-w-[40rem]")}>{lead}</p> : null}
    </div>
  )
}

/** Numbered marker (anatomy callouts). */
export function StepNumber({ n, className }: { n: number; className?: string }) {
  return (
    <span aria-hidden className={cn("num flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground", className)}>
      {n.toLocaleString("en-US")}
    </span>
  )
}
