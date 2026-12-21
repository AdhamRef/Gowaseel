import Link from "next/link"
import { ArrowLeft, Check } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, PANEL } from "./ui"

/**
 * One closing invitation in an inset photo panel (landing v5, dark): the text
 * sits on a navy wash at the top; Cairo and the Nile at dusk show through at the
 * bottom. One line, the primary action, short true chips. No new claims.
 */
export function FinalCta({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const f = HOME.final
  const chips = [...(caps.trial ? [f.trial(caps.trialSize)] : []), ...f.chips]
  return (
    <section id="final" aria-labelledby="final-title" className={cn(PANEL, "gw-cv mb-3 scroll-mt-24 bg-[#070D1E] text-center after:ring-[#1C2A50] sm:mb-4 lg:mb-6")}>
      {/* Cairo (Unsplash License), under a navy wash so the text stays readable. */}
      <img
        src={f.photo.src}
        alt=""
        aria-hidden
        width={1600}
        height={900}
        loading="lazy"
        decoding="async"
        className="gw-drift absolute inset-0 -z-20 h-full w-full object-cover saturate-[0.85] object-[6%_100%] sm:object-[22%_100%] lg:object-[50%_100%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#070D1E_0%,rgba(7,13,30,0.94)_48%,rgba(7,13,30,0.6)_70%,rgba(7,13,30,0.25)_100%)] sm:bg-[linear-gradient(180deg,#070D1E_0%,rgba(7,13,30,0.92)_40%,rgba(7,13,30,0.55)_64%,rgba(7,13,30,0.2)_100%)]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_30%,rgba(59,103,214,0.28),transparent_70%)]" />
      <div aria-hidden className="mk-grid mk-mask-top absolute inset-0 -z-10 opacity-50" />
      <div aria-hidden className="absolute left-1/2 top-[34%] -z-10 hidden aspect-square w-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-[#8FB0FF]/10 sm:block" />
      <div aria-hidden className="absolute left-1/2 top-[34%] -z-10 hidden aspect-square w-[58rem] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-[#8FB0FF]/[0.06] sm:block" />
      <div data-reveal className="relative mx-auto max-w-3xl px-5 pb-52 pt-14 sm:px-8 sm:pb-64 sm:pt-20 lg:pb-72 lg:pt-24">
        <h2 id="final-title" className="text-balance text-[2rem] font-extrabold leading-[1.35] text-white sm:text-5xl sm:leading-[1.3]">
          {f.headline}
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-mk-body sm:text-lg">{f.lead}</p>
        <p className="mt-9">
          <Link
            href={ctaHref}
            data-cta="final"
            className={cn(BTN_PRIMARY, "group h-14 w-full max-w-sm px-8 text-base shadow-[0_0_0_1px_rgba(143,176,255,0.25),0_18px_44px_-12px_color-mix(in_srgb,var(--cta)_85%,transparent)] sm:w-auto sm:max-w-none lg:text-lg")}
          >
            {ctaLabel}
            <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
          </Link>
        </p>
        <ul className="mt-7 flex flex-wrap justify-center gap-2.5">
          {chips.map((x) => (
            <li key={x} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3.5 py-1.5 text-sm font-medium text-mk-ink ring-1 ring-inset ring-white/10 sm:backdrop-blur-sm">
              <Check className="h-3.5 w-3.5 text-mk-pink-ink" strokeWidth={3} aria-hidden /> {x}
            </li>
          ))}
        </ul>
      </div>
      <span dir="ltr" className="absolute bottom-3 start-4 rounded-full bg-black/50 px-2 py-0.5 text-[0.625rem] text-white/70">
        {f.photo.credit}
      </span>
    </section>
  )
}
