import { Children, isValidElement, type ReactElement, type ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Plus } from "lucide-react"
import { cn } from "@/components/public/cn"
import { buttonVariants } from "@/components/ui/button"
import { Guilloche } from "@/components/brand/guilloche"
import { IconTile } from "@/components/public/landing/ui"
import { SiteHeader } from "./site-header"
import { UtmCapture } from "./utm-capture"
import { SiteFooter } from "./site-footer"

/**
 * Shared building blocks for the public (marketing / legal) pages — Direction B
 * «بنكي» (.audit/reports/design-system-b.md): white paper and blue-grey canvas
 * bands, navy ink, one action blue, hairline cards with layered ink shadows, and
 * at most one navy band per page. Tokens only. Server-safe.
 */

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/** Inline text link inside marketing copy. */
export const textLink = `font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary ${focusRing}`

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background text-foreground">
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
  return <div className={cn("container-page", className)}>{children}</div>
}

/** Small label above a title. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-meta font-semibold text-primary", className)}>{children}</p>
}

/** Kept for old imports: Direction B has no textures, so this renders nothing. */
export function SectionTexture(_: { variant?: "dots" | "grid"; glow?: boolean; className?: string }) {
  return null
}

/** Hero backdrop: a faint guilloche rosette fading out at the end side (parent: relative isolate overflow-hidden). */
export function HeroBackdrop() {
  return <Guilloche variant="rosette" className="pointer-events-none absolute -end-48 -top-48 -z-10 size-[40rem] text-primary/[0.07]" />
}

export function Section({
  children,
  className,
  id,
  labelledBy,
  tone = "white",
}: {
  children: ReactNode
  className?: string
  id?: string
  labelledBy?: string
  /** white = paper, cream = the blue-grey canvas band. */
  tone?: "white" | "cream"
  texture?: "dots" | "grid"
}) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("scroll-mt-20 py-16 md:py-24", tone === "cream" ? "bg-canvas" : "bg-background", className)}>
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
    <div className={cn("mb-10 md:mb-12", center ? "mx-auto max-w-[44rem] text-center" : "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between")}>
      <div className={cn(!center && "max-w-[44rem]")}>
        {eyebrow ? (
          <Eyebrow className={cn("mb-3 flex items-center gap-2", center && "justify-center")}>
            <span aria-hidden className="h-px w-6 bg-primary/40" /> {eyebrow}
          </Eyebrow>
        ) : null}
        <h2 id={id} className="font-display text-h1 font-bold text-foreground">
          {title}
        </h2>
        {lead ? <p className="mt-4 text-lead text-muted-foreground">{lead}</p> : null}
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
  dataCta,
}: {
  href: string
  children: ReactNode
  variant?: "primary" | "outline" | "light" | "ghost"
  size?: "lg" | "xl"
  className?: string
  dataCta?: string
}) {
  const v = variant === "primary" ? "default" : variant === "light" ? "outline" : variant
  return (
    <Link href={href} data-cta={dataCta} className={cn(buttonVariants({ variant: v, size }), "group", className)}>
      {children}
    </Link>
  )
}

/** The pair of hero buttons + a small trust line. */
export function CtaRow({ children, note, center = false, className }: { children: ReactNode; note?: ReactNode; center?: boolean; className?: string }) {
  return (
    <div className={cn("mt-8", className)}>
      <div className={cn("flex flex-col gap-2.5 sm:flex-row", center && "items-stretch justify-center sm:items-center")}>{children}</div>
      {note ? <p className={cn("mt-3 text-meta text-muted-foreground", center && "text-center")}>{note}</p> : null}
    </div>
  )
}

/** Static FAQ (no JS): native <details>, 56px rows, «+» that turns to «×». */
export function FaqList({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-card">
      {items.map((it) => (
        <details key={it.q} className="group">
          <summary className={cn("flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-foreground transition-colors duration-[var(--dur-1)] hover:bg-canvas sm:px-6 [&::-webkit-details-marker]:hidden", focusRing)}>
            <span>{it.q}</span>
            <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full border text-primary transition-transform duration-[var(--dur-2)] group-open:rotate-45 motion-reduce:transition-none">
              <Plus className="size-4" />
            </span>
          </summary>
          <div className="max-w-[40rem] px-5 pb-5 text-body text-muted-foreground sm:px-6">{it.a}</div>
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
          <h2 id={id} className="font-display text-h1 font-bold text-foreground">
            {title}
          </h2>
          {lead ? <div className="mt-4 text-body text-muted-foreground">{lead}</div> : null}
        </div>
        <FaqList items={items} />
      </div>
    </Section>
  )
}

/** The deep-blue panel from the homepage hero: holds one visual or one message per page. */
export function Stage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("hero-stage relative isolate overflow-hidden rounded-3xl text-white shadow-xl", className)}>
      <div aria-hidden className="hero-dots absolute inset-0 -z-10" />
      {children}
    </div>
  )
}

/** Page hero on canvas (pricing, contact …). */
export function PageHero({ eyebrow, title, lead, children, center = false }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; children?: ReactNode; center?: boolean }) {
  return (
    <div className="relative isolate overflow-hidden border-b bg-canvas">
      <HeroBackdrop />
      <Container className={cn("py-14 md:py-20", center && "text-center")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 className={cn("mt-3 max-w-[44rem] font-display text-display font-bold text-foreground", center && "mx-auto")}>{title}</h1>
        {lead ? <p className={cn("mt-5 max-w-[40rem] text-lead text-muted-foreground", center && "mx-auto")}>{lead}</p> : null}
        {children ? <div className={cn("mt-8 flex flex-wrap gap-2.5", center && "justify-center")}>{children}</div> : null}
      </Container>
    </div>
  )
}

/** Split hero on canvas: copy on the start side, a visual on the end side. */
export function SplitHero({ eyebrow, title, lead, actions, note, visual }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; actions?: ReactNode; note?: ReactNode; visual: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden border-b bg-canvas">
      <HeroBackdrop />
      <Container className="grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
        <div>
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <h1 className="mt-3 font-display text-display font-bold text-foreground">{title}</h1>
          {lead ? <p className="mt-5 max-w-[36rem] text-lead text-muted-foreground">{lead}</p> : null}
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

/** Step stages deepen from pale to brand blue, first to last (same as the homepage steps). */
function stageClass(i: number, n: number) {
  if (i === n - 1) return "hero-stage"
  return ["bg-accent", "bg-[linear-gradient(200deg,#dbe5fd,#b9cdfb)]", "bg-[linear-gradient(200deg,#c3d4fb,#8fb0f8)]"][Math.min(i, 2)]
}

/** Numbered step cards: a shaded stage (mini UI or icon), then the number, title and one line. */
export function StepFlow({ steps, className }: { steps: FlowStep[]; tone?: "light" | "dark"; className?: string }) {
  const cols = steps.length >= 4 ? "sm:grid-cols-2 lg:grid-cols-4" : steps.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2"
  return (
    <ol className={cn("grid gap-3 sm:gap-5", cols, className)}>
      {steps.map((s, i) => (
        <li key={i} className="flex flex-col overflow-hidden rounded-3xl border bg-card shadow-card">
          {s.visual || s.icon ? (
            <div aria-hidden className={cn("flex items-center justify-center px-5", "max-sm:hidden", s.visual ? "h-48" : "h-28", stageClass(i, steps.length))}>
              {s.visual ? (
                <div className="w-full max-w-[15rem]">{s.visual}</div>
              ) : (
                <span className="grid size-14 place-items-center rounded-2xl bg-card text-primary shadow-lg [&_svg]:size-7">{s.icon}</span>
              )}
            </div>
          ) : null}
          <div className="flex flex-1 items-start gap-3.5 p-5 sm:p-6">
            <span aria-hidden className="num grid size-9 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground">
              {i + 1}
            </span>
            <div className="min-w-0">
              {s.title ? <h3 className="pt-0.5 font-display text-lg font-bold leading-8 text-foreground">{s.title}</h3> : null}
              <p className={cn("text-body text-muted-foreground", s.title && "mt-1")}>{s.body}</p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

export interface Benefit {
  icon?: ReactNode
  /** Kept for old callers; Direction B uses one accent tile. */
  hue?: string
  title?: ReactNode
  body: ReactNode
}

/** Grid of paper feature cards, each with a soft accent icon tile. */
export function BenefitGrid({ items, cols = 2, className }: { items: Benefit[]; cols?: 2 | 3 | 4; className?: string }) {
  const colCls = cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : cols === 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"
  return (
    <ul className={cn("grid gap-3 sm:gap-5", colCls, className)}>
      {items.map((b, i) => (
        <li key={i} className="flex items-center gap-4 rounded-3xl border bg-card p-5 shadow-card sm:block sm:p-6">
          {b.icon ? <IconTile size="lg">{b.icon}</IconTile> : null}
          <div className="min-w-0">
            {b.title ? <h3 className={cn("font-display text-lg font-bold text-foreground", b.icon && "sm:mt-5")}>{b.title}</h3> : null}
            <p className={cn("text-body text-muted-foreground", b.title && "mt-1")}>{b.body}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Closing band — the page's one navy surface (`surface-ink`) with a white guilloche rosette. */
export function CtaBand({ id, title, lead, children }: { id: string; title: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id="final" aria-labelledby={id} className="surface-ink final-stage relative isolate overflow-hidden">
      <Guilloche variant="rosette" className="absolute start-1/2 top-1/2 -z-10 size-[44rem] -translate-y-1/2 translate-x-1/2 text-white/[0.07]" />
      <div className="container-page py-20 text-center md:py-28">
        <h2 id={id} className="mx-auto max-w-[44rem] font-display text-h1 font-bold text-white md:text-display">
          {title}
        </h2>
        {lead ? <p className="mx-auto mt-4 max-w-[36rem] text-lead text-ink-muted">{lead}</p> : null}
        <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">{children}</div>
      </div>
    </section>
  )
}

/** Light closing panel (pages that already have a navy band). */
export function CtaPanel({ id, title, lead, children }: { id: string; title: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-accent px-6 py-12 text-center sm:px-16">
      <h2 id={id} className="font-display text-h2 font-bold text-foreground">
        {title}
      </h2>
      {lead ? <p className="mx-auto mt-3 max-w-[36rem] text-body text-muted-foreground">{lead}</p> : null}
      <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">{children}</div>
    </div>
  )
}

export function NoteBox({ title, children, tone = "info" }: { title?: string; children: ReactNode; tone?: "info" | "warning" }) {
  return (
    <div
      role="note"
      className={cn(
        "rounded-lg border-s-4 px-4 py-3 text-body",
        tone === "warning" ? "border-warning bg-warning-soft text-warning-ink" : "border-primary bg-accent text-accent-foreground",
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

/** Table of contents entries from the page's <LegalSection> children. */
function tocOf(children: ReactNode): { id: string; title: string }[] {
  return Children.toArray(children)
    .filter((c): c is ReactElement<{ id: string; title: string }> => isValidElement(c) && c.type === LegalSection)
    .map((c) => ({ id: c.props.id, title: c.props.title }))
}

/**
 * Legal / editorial reading template: a quiet canvas header (title, last updated,
 * sibling policies), then a 44rem reading column; from 1024px a sticky table of
 * contents on the start side. No motion.
 */
export function LegalPage({ title, updated, children, eyebrow = "قانوني", lead, summary }: { title: string; updated: string; children: ReactNode; eyebrow?: string; lead?: ReactNode; /** The policy in a few plain lines, before the full text. */ summary?: ReactNode[] }) {
  const toc = tocOf(children)
  return (
    <PublicShell>
      <div className="border-b bg-canvas">
        <Container className="py-12 md:py-16">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="mt-3 max-w-[44rem] font-display text-h1 font-bold text-foreground md:text-display">{title}</h1>
          {lead ? <p className="mt-4 max-w-[40rem] text-lead text-muted-foreground">{lead}</p> : null}
          <p className="mt-3 text-meta text-muted-foreground">آخر تحديث: {updated}</p>
          <nav aria-label="صفحات قانونية" className="-mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={cn("inline-flex h-11 shrink-0 items-center rounded-full border bg-card px-4 text-sm font-medium text-foreground transition-colors duration-[var(--dur-1)] hover:border-border-strong hover:bg-background md:h-9", focusRing)}>
                {l.label}
              </Link>
            ))}
          </nav>
        </Container>
      </div>
      <Container className="py-12 md:py-16">
        <div className={cn("grid gap-12", toc.length > 2 && "lg:grid-cols-[14rem_minmax(0,44rem)] lg:gap-16")}>
          {toc.length > 2 ? (
            <nav aria-label="محتوى الصفحة" className="hidden lg:block">
              <div className="sticky top-24">
                <p className="text-meta font-semibold text-muted-foreground">في الصفحة دي</p>
                <ol className="mt-3 space-y-1 border-s">
                  {toc.map((t) => (
                    <li key={t.id}>
                      <a href={`#${t.id}`} className={cn("-ms-px block border-s-2 border-transparent py-1.5 ps-4 text-sm text-muted-foreground transition-colors duration-[var(--dur-1)] hover:border-primary hover:text-foreground", focusRing)}>
                        {t.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>
          ) : null}
          <div className="max-w-[44rem] space-y-10 text-body text-foreground">
            {summary?.length ? (
              <section aria-label="الخلاصة" className="rounded-3xl bg-accent p-6 sm:p-7">
                <h2 className="font-display text-h3 font-bold text-foreground">الخلاصة في سطور</h2>
                <ul className="mt-4 space-y-3">
                  {summary.map((t, i) => (
                    <li key={i} className="flex items-start gap-3 font-medium">
                      <span aria-hidden className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3" strokeWidth={3.5} />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {children}
          </div>
        </div>
      </Container>
    </PublicShell>
  )
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-24">
      <h2 id={id} className="mb-3 font-display text-h3 font-bold text-foreground">
        {title}
      </h2>
      <div className="space-y-3 text-muted-foreground [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:ps-5 [&_ul]:marker:text-primary/60">{children}</div>
    </section>
  )
}

/** Forward arrow for marketing links (RTL: points left). */
export function Forward({ className }: { className?: string }) {
  return <ArrowLeft className={cn("size-4 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none", className)} aria-hidden />
}
