import Link from "next/link"
import type { ReactNode } from "react"
import { Briefcase, MapPin, MessageCircle, Search, SearchCheck } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, IconTile, MkHeading, MkSection, StepNumber } from "./ui"

const STEP_ICONS: ReactNode[] = [<Briefcase key="b" />, <MapPin key="m" />, <SearchCheck key="s" />, <MessageCircle key="c" />]

const chip = "inline-flex items-center gap-1.5 rounded-lg border border-mk-line bg-white px-2.5 py-1 text-xs font-semibold text-mk-body"

/** Small product-state hints under each step (no numbers or results claimed). */
const HINTS: ReactNode[] = [
  <span key="offer" className="flex flex-wrap items-center gap-1.5">
    <span className={chip}>تصميم مواقع</span>
    <span aria-hidden className="text-mk-muted">←</span>
    <span className={chip}>عيادات أسنان</span>
  </span>,
  <span key="area" className="flex flex-wrap items-center gap-1.5">
    <span className={chip}>
      <MapPin className="h-3.5 w-3.5 text-mk-pink-ink" aria-hidden /> القاهرة
    </span>
    <span className={chip}>المعادي</span>
  </span>,
  <span key="discover" className={cn(chip, "w-full max-w-[14rem] flex-col items-stretch gap-1.5")}>
    <span className="flex items-center gap-1.5">
      <Search className="h-3.5 w-3.5 text-mk-pink-ink" aria-hidden /> بيدوّر في المصادر المتاحة…
    </span>
    <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-mk-canvas">
      <span className="block h-full w-2/3 rounded-full bg-mk-plum" />
    </span>
  </span>,
  <span key="reach" className="flex flex-wrap items-center gap-1.5">
    <span className="rounded-full bg-pink-50 px-2.5 py-1 text-xs font-bold text-pink-800">اتواصلت</span>
    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">مهتم</span>
  </span>,
]

export function StepJourney({ caps }: { caps: PublicCapabilities }) {
  const h = HOME.how
  const s = h.steps
  const steps = [
    s.offer,
    s.area,
    { title: s.discover.title, body: caps.trial ? s.discover.trial(caps.trialSize) : s.discover.body },
    { title: s.reach.title, body: s.reach.body + (caps.export ? s.reach.export : "") + (caps.ai ? s.reach.ai : "") },
  ]
  return (
    <MkSection id="how" labelledBy="how-title" texture="grid">
      <MkHeading id="how-title" eyebrow={h.eyebrow} title={h.headline} />
      <ol className="relative grid gap-10 lg:grid-cols-4 lg:gap-8 lg:before:absolute lg:before:inset-x-[12%] lg:before:top-4 lg:before:h-px lg:before:bg-mk-line">
        {steps.map((step, i) => (
          <li
            key={step.title}
            className={cn(
              "relative flex gap-4 lg:flex-col lg:items-start lg:gap-4",
              // Mobile: a vertical rail linking the numbers.
              i < steps.length - 1 && "before:absolute before:bottom-[-2.5rem] before:right-4 before:top-10 before:w-px before:bg-mk-line lg:before:hidden",
            )}
          >
            <StepNumber n={i + 1} className="relative z-10 ring-8 ring-white" />
            <div className="min-w-0 flex-1 space-y-2 rounded-mk-card border border-mk-line bg-white/95 p-5 shadow-mk-card lg:w-full">
              <h3 className="flex items-center gap-2.5 text-lg font-bold text-mk-ink">
                <IconTile size="sm" tone="accent">
                  {STEP_ICONS[i]}
                </IconTile>
                {step.title}
              </h3>
              <p className="text-[0.9375rem] leading-7 text-mk-body">{step.body}</p>
              <div className="pt-2">{HINTS[i]}</div>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-12 text-center">
        <Link href="/start" data-cta="how" className={cn(BTN_PRIMARY, "h-12 px-7 text-base")}>
          {h.cta}
        </Link>
      </p>
    </MkSection>
  )
}
