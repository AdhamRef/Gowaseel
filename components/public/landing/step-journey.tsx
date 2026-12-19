import Link from "next/link"
import { ArrowLeft, Check, CheckCircle2, ChevronDown } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { ClientRecord } from "./lead-anatomy"
import { BTN_PRIMARY, ExampleBadge, MkHeading, MkSection, StepNumber } from "./ui"

const S = HOME.how.steps

/** Step 1: the real /start questions, in miniature. */
function PlanMock() {
  const m = S.plan.mock
  const field = "flex items-center justify-between rounded-lg bg-white px-3 py-2 text-[0.6875rem] text-mk-muted ring-1 ring-mk-line"
  return (
    <div className="space-y-2">
      <div className={field}>
        <span>
          {m.offer}
          <span aria-hidden className="gw-caret ms-0.5 inline-block h-3 w-px translate-y-0.5 bg-mk-ink" />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className={field}>
          {m.who} <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        </div>
        <div className={field}>
          {m.where} <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        </div>
      </div>
      <div className="rounded-lg bg-cta py-2 text-center text-[0.6875rem] font-bold text-white">{m.cta}</div>
    </div>
  )
}

/** Step 2: the free plan, ready. */
function RevealMock() {
  const m = S.reveal.mock
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-mk-line">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold text-mk-ink">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> {m.title}
        </p>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[0.625rem] font-bold text-emerald-700">{m.free}</span>
      </div>
      <ul className="mt-3 space-y-2">
        {m.lines.map((l, i) => (
          <li key={l} className="flex items-center gap-2 text-[0.6875rem] text-mk-body">
            <Check className="h-3 w-3 shrink-0 text-mk-plum" strokeWidth={3} aria-hidden />
            <span className="shrink-0">{l}</span>
            <span aria-hidden className="h-1.5 flex-1 rounded-full bg-mk-line/80" style={{ maxWidth: `${70 - i * 15}%` }} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * How it works, in three cards that mirror the real journey: /start (2 screens)
 * → free plan, then pick a package → clients delivered. Card 1 is highlighted
 * as the starting point; each card shows a small, labelled UI vignette.
 */
export function StepJourney({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const h = HOME.how
  const steps = [
    { title: S.plan.title, body: S.plan.body, mock: <PlanMock /> },
    { title: S.reveal.title, body: S.reveal.body, mock: <RevealMock /> },
    { title: S.deliver.title, body: S.deliver.body + (caps.export ? S.deliver.export : "") + (caps.ai ? S.deliver.ai : ""), mock: <ClientRecord /> },
  ]
  return (
    <MkSection id="how" labelledBy="how-title">
      <MkHeading id="how-title" eyebrow={h.eyebrow} title={h.headline} />
      <ol className="relative grid gap-6 lg:grid-cols-3 lg:gap-6">
        <span aria-hidden className="absolute inset-x-[16%] top-[5.5rem] hidden border-t-2 border-dashed border-mk-line lg:block" />
        {steps.map((s, i) => (
          <li
            key={s.title}
            data-reveal
            style={{ ["--reveal-i" as string]: i }}
            className={cn("gw-hover-lift relative flex flex-col rounded-[1.5rem] bg-white p-5 shadow-mk-card sm:p-6", i === 0 ? "ring-2 ring-cta" : "ring-1 ring-mk-line")}
          >
            {i === 0 ? <span className="absolute -top-3 start-6 rounded-full bg-cta px-3 py-1 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(59,103,214,0.9)]">{h.start}</span> : null}
            <div aria-hidden={i < 2 || undefined} className="relative h-40 overflow-hidden rounded-2xl bg-mk-canvas p-4 ring-1 ring-inset ring-mk-line">
              {s.mock}
            </div>
            <div className="mt-5 flex items-start gap-3">
              <StepNumber n={i + 1} />
              <div>
                <h3 className="text-lg font-bold leading-8 text-mk-ink">{s.title}</h3>
                <p className="mt-1 text-[0.9375rem] leading-7 text-mk-body">{s.body}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 flex justify-center">
        <ExampleBadge>الشاشات مثال توضيحي</ExampleBadge>
      </p>
      <div className="mt-10 flex flex-col items-center gap-3">
        <Link href={ctaHref} data-cta="how" className={cn(BTN_PRIMARY, "group h-14 w-full max-w-sm px-8 text-base sm:w-auto sm:max-w-none")}>
          {ctaLabel}
          <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
        </Link>
        <p className="text-sm text-mk-muted">{HOME.hero.micro}</p>
      </div>
    </MkSection>
  )
}
