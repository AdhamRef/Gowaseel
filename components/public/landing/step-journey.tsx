import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Check, ChevronDown, MapPin, MessageCircle, Phone, Target, UserRound } from "lucide-react"
import { HOME } from "@/content/copy"
import { buttonVariants } from "@/components/ui/button"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/components/public/cn"
import { ExampleNote, MkHeading, MkSection } from "./ui"

const S = HOME.how.steps

/** Step 1: the brief bar in miniature (the real /start questions). */
function PlanMock() {
  const m = S.plan.mock
  return (
    <div className="space-y-2.5 rounded-2xl bg-card p-4 shadow-xl">
      {[{ I: Target, v: m.who }, { I: MapPin, v: m.where }].map(({ I, v }) => (
        <span key={v} className="flex h-11 items-center gap-2.5 rounded-lg border bg-canvas px-3 text-sm font-semibold text-foreground">
          <I className="size-4 text-primary" />
          <span className="flex-1 truncate">{v}</span>
          <ChevronDown className="size-4 text-subtle-foreground" />
        </span>
      ))}
      <span className="flex h-11 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-primary">{m.cta}</span>
    </div>
  )
}

/** Step 2: the free plan, ticked off line by line. */
function PlanReceipt() {
  const m = S.reveal.mock
  return (
    <div className="rounded-2xl bg-card p-5 shadow-xl">
      <p className="font-display text-base font-bold text-foreground">
        {m.title}
      </p>
      <ul className="mt-3 divide-y">
        {m.lines.map((l) => (
          <li key={l.k} className="flex h-11 items-center gap-2.5 text-sm">
            <span className="grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
              <Check className="size-3" strokeWidth={3.5} />
            </span>
            <span className="text-muted-foreground">{l.k}</span>
            <span className="ms-auto font-semibold text-foreground">{l.v}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Step 3: the list, ready to call. */
function ListMock() {
  return (
    <div className="divide-y overflow-hidden rounded-2xl bg-card shadow-xl">
      {["010 •••• ••41", "012 •••• ••08", "011 •••• ••73"].map((n, i) => (
        <span key={n} className="flex h-[3.625rem] items-center gap-3 px-4">
          <span className="grid size-9 place-items-center rounded-lg bg-accent text-primary">
            <UserRound className="size-4" strokeWidth={1.75} />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold leading-5 text-foreground">
              {HOME.hero.figure.neutral.one} {i + 1}
            </span>
            <bdi dir="ltr" className="num block text-xs text-muted-foreground rtl:text-right">
              {n}
            </bdi>
          </span>
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Phone className="size-4" />
          </span>
          <span className="grid size-9 place-items-center rounded-lg bg-success-soft text-success-ink">
            <MessageCircle className="size-4" />
          </span>
        </span>
      ))}
    </div>
  )
}

/**
 * How it works: three cards that mirror the real journey (/start → the free plan,
 * then a balance → clients delivered). One big picture and one line each; the
 * stages deepen from pale to the hero's blue as the visitor gets closer to clients. One «مثال توضيحي» caption under the row.
 */
export function StepJourney({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const h = HOME.how
  const steps: { title: string; body: string; mock: ReactNode; stage: string }[] = [
    { title: S.plan.title, body: S.plan.body, mock: <PlanMock />, stage: "bg-accent" },
    { title: S.reveal.title, body: S.reveal.body, mock: <PlanReceipt />, stage: "bg-[linear-gradient(200deg,#c3d4fb,#8fb0f8)]" },
    { title: S.deliver.title, body: S.deliver.body + (caps.export ? S.deliver.export : "") + (caps.ai ? S.deliver.ai : ""), mock: <ListMock />, stage: "hero-stage" },
  ]
  return (
    <MkSection id="how" labelledBy="how-title">
      <MkHeading id="how-title" eyebrow={h.eyebrow} title={h.headline} />
      <ol className="mt-10 grid gap-5 md:mt-14 lg:grid-cols-3 lg:gap-6">
        {steps.map((s, i) => (
          <li key={s.title} data-reveal style={{ ["--reveal-i" as string]: i }} className="flex flex-col overflow-hidden rounded-3xl border bg-card shadow-card">
            <div aria-hidden className={cn("flex h-[17rem] items-center justify-center px-6", s.stage)}>
              <div className="scene-rise w-full max-w-[19rem]">{s.mock}</div>
            </div>
            <div className="flex flex-1 items-start gap-4 p-6">
              <span aria-hidden className="num grid size-11 shrink-0 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                {i + 1}
              </span>
              <div>
                <h3 className="font-display text-h3 font-bold text-foreground">
                  {s.title}
                  {i === 0 ? <span className="ms-2 inline-block rounded-full bg-success-soft px-2.5 align-middle font-sans text-xs font-semibold leading-6 text-success-ink">{h.free}</span> : null}
                </h3>
                <p className="mt-1.5 text-body text-muted-foreground">{s.body}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <ExampleNote className="mt-5 text-center">{h.examples}</ExampleNote>
      <div className="mt-8 flex justify-center">
        <Link href={ctaHref} data-cta="how" className={cn(buttonVariants({ size: "xl" }), "group w-full max-w-sm sm:w-auto sm:max-w-none")}>
          {ctaLabel}
          <ArrowLeft className="size-5 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
        </Link>
      </div>
    </MkSection>
  )
}
