import Link from "next/link"
import { ArrowLeft, Check, Infinity as InfinityIcon, Receipt, Smartphone, Wallet } from "lucide-react"
import type { ReactNode } from "react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"

/** The facts strip under the hero: the commercial terms as one floating card (POLICY has the full wording). */
export function FactsStrip({ caps }: { caps: PublicCapabilities }) {
  const f = HOME.facts
  const items: { icon: ReactNode; text: string }[] = [
    { icon: <Receipt />, text: f.chargeOnDelivery },
    { icon: <InfinityIcon />, text: f.noExpiry },
    { icon: <Wallet />, text: f.oneTime },
    ...(caps.checkout ? [{ icon: <Smartphone />, text: f.payment }] : []),
  ]
  return (
    <div className="relative z-10 mx-auto max-w-6xl px-4 pb-6 sm:px-6 lg:px-8">
      <p className="sr-only">{f.label}</p>
      <ul
        data-reveal
        className="grid grid-cols-1 divide-y divide-mk-line overflow-hidden rounded-3xl border border-mk-line bg-white/90 shadow-[0_30px_60px_-35px_rgba(16,24,39,0.35)] backdrop-blur sm:grid-cols-2 sm:divide-y-0 lg:flex lg:divide-x lg:divide-x-reverse"
      >
        {items.map((x) => (
          <li key={x.text} className="flex flex-1 items-center gap-3 px-5 py-4 text-sm font-semibold text-mk-ink sm:py-5">
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cta to-mk-plum text-white shadow-[0_8px_18px_-8px_rgba(59,103,214,0.7)] [&_svg]:h-5 [&_svg]:w-5">
              {x.icon}
            </span>
            {x.text}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One closing invitation over a full-width Cairo photo — one line, the primary action, short reassurance. No new claims. */
export function FinalCta({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const f = HOME.final
  const notes = [...(caps.trial ? [f.trial(caps.trialSize)] : []), ...f.reassurance.filter((x) => caps.checkout || !x.includes("فودافون"))]
  return (
    <section aria-labelledby="final-title" className="relative isolate overflow-hidden bg-mk-ink px-4 py-24 text-center sm:px-6 sm:py-32 lg:px-8">
      {/* Cairo (Unsplash License), darkened under a brand wash so the text stays readable. */}
      <img src={f.photo.src} alt="" aria-hidden loading="lazy" decoding="async" className="gw-kenburns absolute inset-0 -z-20 h-full w-full object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b1a3c] via-[#0b1a3c]/80 to-[#1d3d8f]/60" />
      <span dir="ltr" className="absolute bottom-3 left-4 text-[0.625rem] text-white/45">
        {f.photo.credit}
      </span>
      <div data-reveal className="mx-auto max-w-3xl">
        <h2 id="final-title" className="text-[2rem] font-extrabold leading-[1.35] text-white sm:text-5xl sm:leading-[1.3]">
          {f.headline}
        </h2>
        <p className="mt-10">
          <Link
            href={ctaHref}
            data-cta="final"
            className="group inline-flex h-14 w-full max-w-sm items-center justify-center gap-2 rounded-2xl bg-white px-8 text-base font-bold text-mk-ink shadow-[0_20px_40px_-15px_rgba(0,0,0,0.5)] transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-mk-ink sm:w-auto sm:max-w-none"
          >
            {ctaLabel}
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        </p>
        <ul className="mt-8 flex flex-wrap justify-center gap-3 text-sm text-white/85">
          {notes.map((x) => (
            <li key={x} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 ring-1 ring-white/15 backdrop-blur">
              <Check className="h-3.5 w-3.5 text-emerald-300" strokeWidth={3} aria-hidden /> {x}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
