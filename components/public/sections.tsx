import type { ReactNode } from "react"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { HueDot, type Hue } from "@/components/kit"
import { SiteHeader } from "./site-header"
import { UtmCapture } from "./utm-capture"
import { SiteFooter } from "./site-footer"

/**
 * Shared building blocks for the public (marketing / legal) pages — dark navy
 * canvas, big confident type, blue primary CTAs, raised navy cards with
 * hairline edges and tinted icon tiles, lifted by the "premium layer"
 * (faded grid/dot textures, soft pastel glows, card sheen, one gradient ring
 * per screen). See docs/ui-guidelines.md. Server-safe.
 */

export const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-1"

/** Inline text link inside marketing copy. */
export const textLink = `font-medium text-foreground underline decoration-white/25 underline-offset-4 hover:decoration-foreground ${focusRing}`

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-mk-navy text-foreground">
      <UtmCapture />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)}>{children}</div>
}

/** Small label above a title (plain text, Clay-style). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[0.8125rem] font-semibold text-muted-foreground", className)}>{children}</p>
}

/** Decorative, faded texture for a marketing surface (parent must be relative + isolate). */
export function SectionTexture({ variant = "dots", glow = false, className }: { variant?: "dots" | "grid"; glow?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}>
      {glow ? <div className="glow-pastel absolute inset-0" /> : null}
      <div className={cn("mask-radial absolute inset-0 opacity-70", variant === "grid" ? "bg-grid-lines" : "bg-dots")} />
    </div>
  )
}

/** Hero texture: faded blueprint grid from the top + soft pastel glow. */
export function HeroBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="glow-pastel absolute inset-0" />
      <div className="bg-grid-lines mask-radial-top absolute inset-0" />
    </div>
  )
}

export function Section({
  children,
  className,
  id,
  labelledBy,
  tone = "white",
  texture,
}: {
  children: ReactNode
  className?: string
  id?: string
  labelledBy?: string
  tone?: "white" | "cream"
  /** Optional faded texture — 1–2 sections per page at most. */
  texture?: "dots" | "grid"
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("scroll-mt-16 py-20 sm:py-28", texture && "relative isolate overflow-hidden", tone === "cream" ? "bg-cream" : "bg-mk-navy", className)}
    >
      {texture ? <SectionTexture variant={texture} /> : null}
      <Container>{children}</Container>
    </section>
  )
}

export function SectionHeading({
  id,
  title,
  lead,
  eyebrow,
  center = false,
  action,
}: {
  id: string
  title: ReactNode
  lead?: ReactNode
  eyebrow?: string
  center?: boolean
  action?: ReactNode
}) {
  return (
    <div className={cn("mb-10 sm:mb-14", center ? "mx-auto max-w-2xl text-center" : "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between")}>
      <div className={cn(!center && "max-w-2xl")}>
        {eyebrow ? <Eyebrow className="mb-3">{eyebrow}</Eyebrow> : null}
        <h2 id={id} className="text-[1.75rem] font-bold leading-[1.2] tracking-tight text-foreground sm:text-[2.5rem]">
          {title}
        </h2>
        {lead ? <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-[1.0625rem] sm:leading-8">{lead}</p> : null}
      </div>
      {action && !center ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function CtaLink({
  href,
  children,
  variant = "primary",
  size = "xl",
  className,
}: {
  href: string
  children: ReactNode
  variant?: "primary" | "outline" | "light" | "ghost"
  size?: "lg" | "xl"
  className?: string
}) {
  const v = variant === "primary" ? "default" : variant === "light" ? "outline" : variant
  return (
    <Link
      href={href}
      className={cn(
        buttonVariants({ variant: v, size }),
        variant === "light" && "border-border bg-card text-foreground hover:border-border hover:bg-card/90",
        className,
      )}
    >
      {children}
    </Link>
  )
}

/** The pair of hero buttons + a small trust line. */
export function CtaRow({ children, note, center = false, className }: { children: ReactNode; note?: ReactNode; center?: boolean; className?: string }) {
  return (
    <div className={cn("mt-8", className)}>
      <div className={cn("flex flex-col gap-2.5 sm:flex-row", center && "items-stretch justify-center sm:items-center")}>{children}</div>
      {note ? <p className={cn("mt-4 text-[0.8125rem] text-muted-foreground", center && "text-center")}>{note}</p> : null}
    </div>
  )
}

export function FaqList({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="card-sheen divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-white/[0.07] bg-card">
      {items.map((it) => (
        <details key={it.q} className="group px-4 sm:px-6">
          <summary className={cn("flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-5 text-[0.9375rem] font-semibold text-foreground [&::-webkit-details-marker]:hidden", focusRing)}>
            <span>{it.q}</span>
            <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div className="-mt-1 pb-5 text-sm leading-7 text-muted-foreground">{it.a}</div>
        </details>
      ))}
    </div>
  )
}

/** Two-column FAQ section body: heading on the start side, accordion on the end. */
export function FaqSection({ id, title = "أسئلة شائعة", lead, items, tone = "cream" }: { id: string; title?: string; lead?: ReactNode; items: { q: string; a: ReactNode }[]; tone?: "white" | "cream" }) {
  return (
    <Section labelledBy={id} tone={tone}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
        <div>
          <h2 id={id} className="text-[1.75rem] font-bold leading-[1.2] tracking-tight text-foreground sm:text-[2.5rem]">
            {title}
          </h2>
          {lead ? <div className="mt-4 text-[0.9375rem] leading-7 text-muted-foreground">{lead}</div> : null}
        </div>
        <FaqList items={items} />
      </div>
    </Section>
  )
}

/** Centred page hero on cream (pricing, contact, legal …). */
export function PageHero({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden border-b border-border bg-cream">
      <HeroBackdrop />
      <Container className="py-16 text-center sm:py-24">
        <div className="animate-fade-up">
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-bold leading-[1.15] tracking-tight text-foreground sm:text-6xl sm:leading-[1.1]">{title}</h1>
          {lead ? <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{lead}</p> : null}
          {children ? <div className="mt-8 flex flex-wrap justify-center gap-2.5">{children}</div> : null}
        </div>
      </Container>
    </div>
  )
}

/** Split hero on cream: copy on the start side, a visual on the end side. */
export function SplitHero({ eyebrow, title, lead, actions, note, visual }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; actions?: ReactNode; note?: ReactNode; visual: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden border-b border-border bg-cream">
      <HeroBackdrop />
      <Container className="grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14">
        <div className="animate-fade-up">
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <h1 className="mt-3 text-4xl font-bold leading-[1.15] tracking-tight text-foreground sm:text-[3.25rem] sm:leading-[1.1]">{title}</h1>
          {lead ? <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{lead}</p> : null}
          {actions ? <CtaRow note={note}>{actions}</CtaRow> : null}
        </div>
        <div className="min-w-0">{visual}</div>
      </Container>
    </div>
  )
}

export interface FlowStep {
  title?: ReactNode
  body: ReactNode
  icon?: ReactNode
  visual?: ReactNode
}

/** Tinted number tiles for step cards (same palette as HueDot). */
const STEP_TILES = [
  "bg-violet-500/15 text-violet-300 ring-violet-500/25",
  "bg-blue-500/15 text-blue-300 ring-blue-500/25",
  "bg-emerald-500/15 text-emerald-300 ring-emerald-500/25",
  "bg-amber-500/15 text-amber-300 ring-amber-500/25",
  "bg-orange-500/15 text-orange-300 ring-orange-500/25",
  "bg-teal-500/15 text-teal-300 ring-teal-500/25",
]

/** Classes for a pastel numbered step badge (index-based colour). */
export function stepTileClass(i: number) {
  return cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[0.5625rem] text-[0.8125rem] font-bold tabular-nums ring-1 ring-inset", STEP_TILES[i % STEP_TILES.length])
}

/** Numbered step cards (Clay "how it works"): white cards, a small number tag, optional mini UI. */
export function StepFlow({ steps, className }: { steps: FlowStep[]; tone?: "light" | "dark"; className?: string }) {
  const cols = steps.length >= 4 ? "sm:grid-cols-2 lg:grid-cols-4" : steps.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2"
  return (
    <ol className={cn("grid gap-4", cols, className)}>
      {steps.map((s, i) => (
        <li key={i} className="card-sheen flex flex-col rounded-xl border border-white/[0.07] bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className={stepTileClass(i)}>{i + 1}</span>
            {s.icon ? <span aria-hidden className="inline-flex">{s.icon}</span> : null}
          </div>
          {s.title ? <h3 className="mt-4 text-[1.0625rem] font-semibold text-foreground">{s.title}</h3> : null}
          <p className={cn("text-sm leading-7 text-muted-foreground", s.title ? "mt-1.5" : "mt-4")}>{s.body}</p>
          {s.visual ? <div className="mt-5 flex-1">{s.visual}</div> : null}
        </li>
      ))}
    </ol>
  )
}

export interface Benefit {
  icon?: ReactNode
  hue?: Hue
  title?: ReactNode
  body: ReactNode
}

const HUE_CYCLE: Hue[] = ["blue", "violet", "emerald", "amber", "coral", "teal", "magenta", "slate"]

/** Grid of white feature cards, each with a pastel icon tile. */
export function BenefitGrid({ items, cols = 2, className }: { items: Benefit[]; cols?: 2 | 3 | 4; className?: string }) {
  const colCls = cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : cols === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"
  return (
    <ul className={cn("grid gap-4", colCls, className)}>
      {items.map((b, i) => (
        <li key={i} className="card-sheen hover-gradient rounded-xl border border-white/[0.07] bg-card p-5 sm:p-6">
          {b.icon ? <HueDot hue={b.hue ?? HUE_CYCLE[i % HUE_CYCLE.length]} icon={b.icon} /> : null}
          {b.title ? <h3 className={cn("text-[0.9375rem] font-semibold text-foreground", b.icon && "mt-4")}>{b.title}</h3> : null}
          <p className={cn("text-sm leading-7 text-muted-foreground", (b.title || b.icon) && "mt-1.5")}>{b.body}</p>
        </li>
      ))}
    </ul>
  )
}

/** Closing call-to-action band: ink surface with pastel glows + a faded dark grid. */
export function CtaBand({ id, title, lead, children }: { id: string; title: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="bg-mk-navy px-4 py-20 sm:px-6 sm:py-28">
      <div className="surface-ink relative isolate mx-auto max-w-6xl overflow-hidden rounded-2xl px-6 py-14 text-center shadow-mk-frame ring-1 ring-white/[0.08] sm:px-16 sm:py-20">
        <div aria-hidden className="bg-grid-lines-dark mask-radial pointer-events-none absolute inset-0 -z-10" />
        <h2 id={id} className="mx-auto max-w-2xl text-[1.75rem] font-bold leading-[1.2] tracking-tight text-white sm:text-[2.75rem]">
          {title}
        </h2>
        {lead ? <p className="mx-auto mt-4 max-w-xl text-[0.9375rem] leading-7 text-white/65 sm:text-base">{lead}</p> : null}
        <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">{children}</div>
      </div>
    </section>
  )
}

/** Light closing panel (kept for pages that want a quieter ending). */
export function CtaPanel({ id, title, lead, children }: { id: string; title: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden rounded-xl border border-border bg-cream px-6 py-12 text-center sm:px-16">
      <SectionTexture variant="dots" />
      <h2 id={id} className="text-2xl font-bold tracking-tight text-foreground sm:text-[2rem] sm:leading-tight">
        {title}
      </h2>
      {lead ? <p className="mx-auto mt-3 max-w-xl text-[0.9375rem] leading-7 text-muted-foreground">{lead}</p> : null}
      <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">{children}</div>
    </div>
  )
}

export function NoteBox({ title, children, tone = "info" }: { title?: string; children: ReactNode; tone?: "info" | "warning" }) {
  return (
    <div
      role="note"
      className={cn(
        "rounded-xl border px-4 py-3 text-sm leading-7",
        tone === "warning" ? "border-amber-500/25 bg-amber-500/10 text-amber-100" : "border-white/[0.07] bg-card text-foreground/85",
      )}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <div>{children}</div>
    </div>
  )
}

export const LEGAL_LINKS = [
  { href: "/terms", label: "الشروط والأحكام" },
  { href: "/privacy", label: "سياسة الخصوصية" },
  { href: "/refund-policy", label: "الاسترجاع والإلغاء" },
  { href: "/delivery-policy", label: "تقديم الخدمة" },
  { href: "/acceptable-use", label: "الاستخدام المقبول" },
  { href: "/about", label: "مين إحنا" },
]

export function LegalPage({ title, updated, children, eyebrow = "قانوني" }: { title: string; updated: string; children: ReactNode; eyebrow?: string }) {
  return (
    <PublicShell>
      <div className="relative isolate overflow-hidden border-b border-border bg-cream">
        <HeroBackdrop />
        <Container className="py-14 sm:py-20">
          <div className="animate-fade-up mx-auto max-w-[45rem]">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">{title}</h1>
            <p className="mt-3 text-[0.8125rem] text-muted-foreground">آخر تحديث: {updated}</p>
            <nav aria-label="صفحات قانونية" className="mt-6 flex flex-wrap gap-2">
              {LEGAL_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full")}>
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>
        </Container>
      </div>
      <Container className="py-12 sm:py-16">
        <div className="mx-auto max-w-[45rem]">
          <div className="space-y-10 text-[0.9375rem] leading-8 text-foreground/90">{children}</div>
        </div>
      </Container>
    </PublicShell>
  )
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-20">
      <h2 id={id} className="mb-3 text-xl font-bold tracking-tight text-foreground">
        {title}
      </h2>
      <div className="space-y-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pr-5 [&_ul]:marker:text-link/70">{children}</div>
    </section>
  )
}
