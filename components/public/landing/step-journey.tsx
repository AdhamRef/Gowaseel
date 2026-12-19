import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Briefcase, CheckCircle2, ClipboardList, MapPin, MessageCircle } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY } from "./ui"

const STEP_ICONS: ReactNode[] = [<Briefcase key="b" />, <ClipboardList key="p" />, <MessageCircle key="c" />]

/**
 * The real journey in three steps: /start (2 screens) → free plan + package → delivered campaign.
 * Split layout: a workspace photo with floating product chips on one side, a numbered timeline on the other.
 */
export function StepJourney({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const h = HOME.how
  const s = h.steps
  const steps = [s.plan, s.reveal, { title: s.deliver.title, body: s.deliver.body + (caps.export ? s.deliver.export : "") + (caps.ai ? s.deliver.ai : "") }]
  return (
    <section id="how" aria-labelledby="how-title" className="gw-cv relative isolate scroll-mt-20 overflow-hidden bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div aria-hidden className="absolute -left-40 top-20 -z-10 h-[28rem] w-[28rem] rounded-full bg-mk-plum/10 blur-3xl" />
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2 lg:gap-20">
        {/* Timeline (first in DOM → right side in RTL) */}
        <div>
          <div data-reveal>
            <p className="text-sm font-bold tracking-wide text-mk-plum">{h.eyebrow}</p>
            <h2 id="how-title" className="mt-3 text-[1.875rem] font-extrabold leading-[1.35] text-mk-ink sm:text-[2.5rem]">
              {h.headline}
            </h2>
            <p className="mt-4 max-w-lg text-base leading-8 text-mk-body sm:text-lg">{h.lead}</p>
          </div>

          <ol className="relative mt-10 space-y-8 before:absolute before:bottom-6 before:right-6 before:top-6 before:w-px before:bg-gradient-to-b before:from-mk-plum/40 before:via-mk-line before:to-transparent">
            {steps.map((step, i) => (
              <li key={step.title} data-reveal style={{ ["--reveal-i" as string]: i + 1 }} className="relative flex gap-5">
                <span
                  aria-hidden
                  className={cn(
                    "relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-[0_10px_24px_-10px_rgba(59,103,214,0.8)] [&_svg]:h-5 [&_svg]:w-5",
                    i === 0 ? "bg-cta" : i === 1 ? "bg-[#3b5bd6]" : "bg-mk-ink",
                  )}
                >
                  {STEP_ICONS[i]}
                </span>
                <div className="pt-1">
                  <p className="text-xs font-bold text-mk-muted">الخطوة {(i + 1).toLocaleString("ar-EG")}</p>
                  <h3 className="mt-1 text-lg font-bold text-mk-ink sm:text-xl">{step.title}</h3>
                  <p className="mt-1.5 max-w-md text-[0.9375rem] leading-7 text-mk-body">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-10">
            <Link href={ctaHref} data-cta="how" className={cn(BTN_PRIMARY, "h-12 px-7 text-base")}>
              {ctaLabel} <ArrowLeft className="h-4 w-4" aria-hidden />
            </Link>
          </p>
        </div>

        {/* Photo with floating product chips (illustrative) */}
        <div data-reveal style={{ ["--reveal-i" as string]: 2 }} className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] sm:aspect-[4/5] shadow-[0_40px_80px_-40px_rgba(16,24,39,0.55)] ring-1 ring-black/5">
            <img src={h.photo.src} alt="" aria-hidden loading="lazy" decoding="async" className="gw-kenburns h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-mk-ink/50 via-transparent to-transparent" />
            <span dir="ltr" className="absolute bottom-3 left-4 text-[0.625rem] text-white/70">
              {h.photo.credit}
            </span>
          </div>

          <div aria-hidden className="animate-float absolute -right-3 top-10 w-60 rounded-2xl border border-white/60 bg-white/90 p-4 shadow-mk-frame backdrop-blur-md sm:-right-8">
            <p className="flex items-center gap-2 text-sm font-bold text-mk-ink">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {h.overlay.plan}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-mk-body">
              <MapPin className="h-3.5 w-3.5 text-mk-plum" /> {h.overlay.target}
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mk-canvas">
              <span className="block h-full w-3/4 rounded-full bg-gradient-to-l from-cta to-mk-plum" />
            </div>
          </div>

          <div aria-hidden className="animate-float absolute -left-3 bottom-14 rounded-2xl border border-white/60 bg-white/90 px-4 py-3 shadow-mk-frame backdrop-blur-md [animation-delay:-3s] sm:-left-8">
            <p className="text-xs font-semibold text-mk-muted">{h.overlay.client}</p>
            <p className="mt-1.5 flex items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">{h.overlay.status}</span>
              <span className="text-[0.6875rem] text-mk-muted">مثال توضيحي</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
