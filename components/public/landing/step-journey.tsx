import Link from "next/link"
import { ArrowLeft, ChevronDown, MapPin, Target } from "lucide-react"
import { HOME } from "@/content/copy"
import { buttonVariants } from "@/components/ui/button"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/components/public/cn"
import { ClientLineMini } from "./lead-anatomy"
import { ExampleNote, MkHeading, MkSection } from "./ui"

const S = HOME.how.steps

/** Step 1: the brief bar in miniature (the real /start questions). */
function PlanMock() {
  const m = S.plan.mock
  const field = "flex h-10 items-center gap-2 rounded-lg border bg-card px-3 text-sm text-foreground"
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div className={field}>
          <Target className="size-4 text-subtle-foreground" aria-hidden /> <span className="flex-1 truncate">{m.who}</span>
          <ChevronDown className="size-4 text-subtle-foreground" aria-hidden />
        </div>
        <div className={field}>
          <MapPin className="size-4 text-subtle-foreground" aria-hidden /> <span className="flex-1 truncate">{m.where}</span>
          <ChevronDown className="size-4 text-subtle-foreground" aria-hidden />
        </div>
      </div>
      <div className="flex h-10 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">{m.cta}</div>
    </div>
  )
}

/** Step 2: the free plan, as a short receipt. */
function PlanReceipt() {
  const m = S.reveal.mock
  return (
    <dl className="space-y-2 rounded-lg border bg-card p-3">
      <p className="text-meta font-semibold text-muted-foreground">{m.title}</p>
      {m.lines.map((l) => (
        <div key={l.k} className="flex items-baseline text-sm">
          <dt className="shrink-0 text-muted-foreground">{l.k}</dt>
          <span aria-hidden className="leader" />
          <dd className="shrink-0 font-semibold text-foreground">{l.v}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * How it works — a numbered tracker that mirrors the real journey: /start (two
 * screens) → the free plan, then a balance → clients delivered. Horizontal from
 * 1024px, vertical below; each step carries a small, real-looking UI snippet
 * (one «مثال توضيحي» caption under the row). The connecting rule is static.
 */
export function StepJourney({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const h = HOME.how
  const steps = [
    { title: S.plan.title, body: S.plan.body, mock: <PlanMock />, free: true },
    { title: S.reveal.title, body: S.reveal.body, mock: <PlanReceipt />, free: false },
    { title: S.deliver.title, body: S.deliver.body + (caps.export ? S.deliver.export : "") + (caps.ai ? S.deliver.ai : ""), mock: <ClientLineMini />, free: false },
  ]
  return (
    <MkSection id="how" labelledBy="how-title">
      <MkHeading id="how-title" eyebrow={h.eyebrow} title={h.headline} />
      <ol className="relative mt-12 grid gap-10 lg:mt-16 lg:grid-cols-3 lg:gap-8">
        {/* The rail between the markers: vertical on phones, horizontal on desktop. */}
        <span aria-hidden className="absolute bottom-10 start-[15px] top-4 w-0.5 rounded-full bg-border-strong lg:inset-x-[16.6%] lg:bottom-auto lg:top-[15px] lg:h-0.5 lg:w-auto" />
        {steps.map((s, i) => (
          <li key={s.title} data-reveal style={{ ["--reveal-i" as string]: i }} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 lg:grid-cols-1 lg:justify-items-center lg:text-center">
            <span
              aria-hidden
              className={cn(
                "num relative z-10 flex size-8 items-center justify-center rounded-full text-sm font-bold",
                i === 0 ? "bg-primary text-primary-foreground ring-4 ring-primary/15" : "border-2 border-border-strong bg-card text-foreground",
              )}
            >
              {i + 1}
            </span>
            <div className="min-w-0 lg:mt-5">
              <h3 className="flex flex-wrap items-center gap-2 font-display text-h3 font-bold text-foreground lg:justify-center">
                {s.title}
                {s.free ? <span className="inline-flex h-6 items-center rounded-full bg-success-soft px-2 text-xs font-semibold text-success-ink">{h.free}</span> : null}
              </h3>
              <p className="mt-1.5 text-body text-muted-foreground">{s.body}</p>
              <div className="mt-5 w-full max-w-[22rem] rounded-xl border bg-canvas p-3 text-start lg:mx-auto">
                {i === 0 ? (
                  // The mock looks like a form, so a tap on it goes where the real one is. Hidden from
                  // keyboard/screen readers: the section's CTA below is the accessible link.
                  <Link href={ctaHref} data-cta="how" aria-hidden tabIndex={-1} className="block rounded-lg transition-opacity hover:opacity-90">
                    {s.mock}
                  </Link>
                ) : (
                  <div aria-hidden={i === 1 || undefined}>{s.mock}</div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <ExampleNote className="mt-6 text-center">{h.examples}</ExampleNote>
      <div className="mt-10 flex justify-center">
        <Link href={ctaHref} data-cta="how" className={cn(buttonVariants({ size: "xl" }), "group w-full max-w-sm sm:w-auto sm:max-w-none")}>
          {ctaLabel}
          <ArrowLeft className="size-5 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
        </Link>
      </div>
    </MkSection>
  )
}
