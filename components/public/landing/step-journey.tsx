import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Briefcase, ClipboardList, MapPin, MessageCircle } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, IconTile, MkHeading, MkSection, StepNumber } from "./ui"

const STEP_ICONS: ReactNode[] = [<Briefcase key="b" />, <ClipboardList key="p" />, <MessageCircle key="c" />]

const chip = "inline-flex items-center gap-1.5 rounded-lg border border-mk-line bg-white px-2.5 py-1 text-xs font-semibold text-mk-body"

/** Small product-state hints under each step (no numbers or results claimed). */
const HINTS: ReactNode[] = [
  <span key="plan" className="flex flex-wrap items-center gap-1.5">
    <span className={chip}>تصميم مواقع</span>
    <span aria-hidden className="text-mk-muted">←</span>
    <span className={chip}>عيادات أسنان</span>
    <span className={chip}>
      <MapPin className="h-3.5 w-3.5 text-mk-pink-ink" aria-hidden /> القاهرة
    </span>
  </span>,
  <span key="reveal" className="flex flex-wrap items-center gap-1.5">
    <span className={chip}>خطة الاستهداف</span>
    <span aria-hidden className="text-mk-muted">←</span>
    <span className={chip}>اختيار الباقة</span>
  </span>,
  <span key="deliver" className="flex flex-wrap items-center gap-1.5">
    <span className="rounded-full bg-pink-50 px-2.5 py-1 text-xs font-bold text-pink-800">اتواصلت</span>
    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">مهتم</span>
  </span>,
]

/** The real journey in three steps: /start (2 screens) → free plan + package → delivered campaign. */
export function StepJourney({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const h = HOME.how
  const s = h.steps
  const steps = [s.plan, s.reveal, { title: s.deliver.title, body: s.deliver.body + (caps.export ? s.deliver.export : "") + (caps.ai ? s.deliver.ai : "") }]
  return (
    <MkSection id="how" labelledBy="how-title" texture="grid">
      <MkHeading id="how-title" eyebrow={h.eyebrow} title={h.headline} />
      <ol className="relative grid gap-8 lg:grid-cols-3 lg:gap-8 lg:before:absolute lg:before:inset-x-[16%] lg:before:top-4 lg:before:h-px lg:before:bg-mk-line">
        {steps.map((step, i) => (
          <li
            data-reveal
            style={{ ["--reveal-i" as string]: i }}
            key={step.title}
            className={cn(
              "relative flex gap-4 lg:flex-col lg:items-start lg:gap-4",
              // Mobile: a vertical rail linking the numbers.
              i < steps.length - 1 && "before:absolute before:bottom-[-2rem] before:right-4 before:top-10 before:w-px before:bg-mk-line lg:before:hidden",
            )}
          >
            <StepNumber n={i + 1} className="relative z-10 ring-8 ring-white" />
            <div className="gw-hover-lift min-w-0 flex-1 space-y-2 rounded-mk-card border border-mk-line bg-white/95 p-5 shadow-mk-card lg:w-full">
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
      <p className="mt-10 text-center">
        <Link href={ctaHref} data-cta="how" className={cn(BTN_PRIMARY, "h-12 px-7 text-base")}>
          {ctaLabel} <ArrowLeft className="h-4 w-4" aria-hidden />
        </Link>
      </p>
    </MkSection>
  )
}
