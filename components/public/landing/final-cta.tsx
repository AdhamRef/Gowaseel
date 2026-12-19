import Link from "next/link"
import { ArrowLeft, Check } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"

/**
 * One closing invitation over a full-width Cairo photo with a half-circle echo
 * of the hero circle: one line, the primary action, short true chips. No new claims.
 */
export function FinalCta({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const f = HOME.final
  const chips = [...(caps.trial ? [f.trial(caps.trialSize)] : []), ...f.chips]
  return (
    <section id="final" data-header-dark aria-labelledby="final-title" className="relative isolate overflow-hidden bg-[#081333] px-4 py-24 text-center sm:px-6 sm:py-32 lg:px-8">
      {/* Cairo (Unsplash License), darkened under a navy wash so the text stays readable. */}
      <img src={f.photo.src} alt="" aria-hidden loading="lazy" decoding="async" className="gw-kenburns absolute inset-0 -z-30 h-full w-full object-cover" />
      <div aria-hidden className="absolute inset-0 -z-20 bg-gradient-to-t from-[#081333] via-[#081333]/85 to-[#163a8f]/70" />
      {/* Half-circle echo of the hero's brand circle. */}
      <div
        aria-hidden
        className="absolute left-1/2 top-full -z-10 aspect-square w-[46rem] max-w-[140vw] rounded-full bg-gradient-to-b from-mk-plum to-mk-pink opacity-40 sm:w-[60rem]"
        style={{ transform: "translate(-50%, -52%)" }}
      />
      <span dir="ltr" className="absolute bottom-3 left-4 text-[0.625rem] text-white/45">
        {f.photo.credit}
      </span>
      <div data-reveal className="mx-auto max-w-3xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-white/90 ring-1 ring-inset ring-white/20">
          <span aria-hidden className="relative flex h-2 w-2">
            <span className="gw-ping absolute inline-flex h-full w-full rounded-full bg-mk-pink" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-mk-pink" />
          </span>
          {f.eyebrow}
        </p>
        <h2 id="final-title" className="mt-6 text-balance text-[2rem] font-extrabold leading-[1.35] text-white sm:text-5xl sm:leading-[1.3]">
          {f.headline}
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-white/75 sm:text-lg">{f.lead}</p>
        <p className="mt-10">
          <Link
            href={ctaHref}
            data-cta="final"
            className="group inline-flex h-14 w-full max-w-sm items-center justify-center gap-2 rounded-2xl bg-white px-8 text-base font-bold text-mk-ink shadow-[0_20px_40px_-15px_rgba(0,0,0,0.5)] transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#081333] sm:w-auto sm:max-w-none"
          >
            {ctaLabel}
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        </p>
        <ul className="mt-8 flex flex-wrap justify-center gap-3 text-sm text-white/85">
          {chips.map((x) => (
            <li key={x} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 ring-1 ring-inset ring-white/15">
              <Check className="h-3.5 w-3.5 text-mk-pink" strokeWidth={3} aria-hidden /> {x}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
