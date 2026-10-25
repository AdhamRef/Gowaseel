import Link from "next/link"
import { ArrowLeft, Check, Infinity as InfinityIcon, Receipt, Rocket, Smartphone, Wallet } from "lucide-react"
import type { ReactNode } from "react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { Texture } from "./ui"

/** The facts strip under the hero product frame: only true, code-backed policies. */
export function FactsStrip({ caps }: { caps: PublicCapabilities }) {
  const f = HOME.facts
  const items: { icon: ReactNode; text: string }[] = [
    { icon: <Receipt />, text: f.chargeOnDelivery },
    { icon: <InfinityIcon />, text: f.noExpiry },
    { icon: <Wallet />, text: f.oneTime },
    ...(caps.checkout ? [{ icon: <Smartphone />, text: f.payment }] : []),
  ]
  return (
    <div className="mx-auto max-w-5xl px-4 pb-14 pt-4 sm:px-6 sm:pb-20 lg:px-8">
      <p className="sr-only">{f.label}</p>
      <ul className="grid grid-cols-1 gap-3 text-sm font-semibold text-mk-body sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center lg:justify-center lg:gap-x-8">
        {items.map((x) => (
          <li key={x.text} className="flex items-center gap-2.5">
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-mk-plum shadow-sm ring-1 ring-mk-line [&_svg]:h-4 [&_svg]:w-4">
              {x.icon}
            </span>
            {x.text}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One closing invitation — not a recap of the page. A dark band so the page ends on a clear decision. */
export function FinalCta({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const f = HOME.final
  const notes = [...(caps.trial ? [f.trial(caps.trialSize)] : []), ...f.reassurance.filter((x) => caps.checkout || !x.includes("فودافون"))]
  return (
    <section aria-labelledby="final-title" className="px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div className="relative isolate mx-auto max-w-5xl overflow-hidden rounded-mk-frame bg-mk-ink px-6 py-14 text-center shadow-mk-frame sm:px-12 sm:py-20">
        <Texture kind="grid-light" mask="center" />
        <div aria-hidden className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-72 w-[40rem] max-w-full -translate-x-1/2 rounded-full bg-mk-plum/45 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-20 -z-10 h-72 w-72 rounded-full bg-mk-pink/20 blur-3xl" />
        <span aria-hidden className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/20 backdrop-blur">
          <Rocket className="h-7 w-7" />
        </span>
        <h2 id="final-title" className="mx-auto max-w-3xl text-[1.75rem] font-extrabold leading-[1.4] text-white sm:text-4xl sm:leading-[1.35]">
          {f.headline}
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-white/75 sm:text-lg">{f.body}</p>
        <p className="mt-8">
          <Link
            href={ctaHref}
            data-cta="final"
            className="group inline-flex h-[3.25rem] items-center justify-center gap-2 rounded-xl bg-white px-8 text-base font-bold text-mk-ink shadow-lg transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-mk-ink"
          >
            {ctaLabel}
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        </p>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/75">
          {notes.map((x) => (
            <li key={x} className="flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} aria-hidden /> {x}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
