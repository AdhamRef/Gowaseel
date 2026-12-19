import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Check, Infinity as InfinityIcon, ReceiptText, RotateCcw } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import type { SocialProof } from "@/server/public/social-proof"
import { ContactCard, FounderCard, Testimonials } from "./social-proof"

type Key = keyof typeof HOME.trust.promises

const ICONS: Record<Key, ReactNode> = {
  charge: <ReceiptText />,
  expiry: <InfinityIcon />,
  refund: <RotateCcw />,
}

/**
 * The one dark band: three promises (all true today: billing, no expiry,
 * refund), a ribbon of facts, then the social-proof stack — founder, direct
 * contact and customer reviews. Each part renders only with real data
 * (or labelled placeholders in preview mode).
 */
export function Trust({ caps, proof }: { caps: PublicCapabilities; proof: SocialProof }) {
  const t = HOME.trust
  const ribbon = [...(caps.sources[0] ? [t.ribbon.source(caps.sources[0])] : []), t.ribbon.dated, t.ribbon.own, t.ribbon.support]
  const hasPeople = !!(proof.founder || proof.contact)
  return (
    <section id="trust" data-header-dark aria-labelledby="trust-title" className="gw-cv relative isolate scroll-mt-20 overflow-hidden bg-[#081333] px-4 py-20 text-white sm:px-6 lg:px-8 lg:py-28">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(59,103,214,0.35),transparent_70%)]" />
      <div aria-hidden className="mk-grid-light mk-mask-top absolute inset-0 -z-10 opacity-70" />
      <div className="mx-auto max-w-6xl">
        <div data-reveal className="mx-auto mb-12 max-w-3xl text-center sm:mb-14">
          <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1 text-xs font-bold text-white/85 ring-1 ring-inset ring-white/15 sm:text-sm">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-mk-pink" /> {t.eyebrow}
          </p>
          <h2 id="trust-title" className="text-balance text-[1.75rem] font-extrabold leading-[1.4] sm:text-4xl sm:leading-[1.35] lg:text-[2.5rem]">
            {t.headline}
          </h2>
        </div>

        <ul className="grid gap-4 md:grid-cols-3 md:gap-5">
          {(Object.keys(t.promises) as Key[]).map((k, i) => {
            const p = t.promises[k]
            return (
              <li key={k} data-reveal style={{ ["--reveal-i" as string]: i }} className="rounded-[1.5rem] bg-gradient-to-b from-white/20 to-white/[0.04] p-px">
                <div className="flex h-full flex-col rounded-[calc(1.5rem-1px)] bg-[#0d1b45] p-6 sm:p-7">
                  <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cta to-mk-pink text-white shadow-[0_12px_28px_-12px_rgba(22,211,202,0.7)] [&_svg]:h-6 [&_svg]:w-6">
                    {ICONS[k]}
                  </span>
                  <h3 className="mt-5 text-lg font-bold">{p.title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-7 text-white/65">{p.body}</p>
                  {"link" in p ? (
                    <Link href="/refund-policy" className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-semibold text-[#8fb0ff] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
                      {p.link} <ArrowLeft className="h-4 w-4" aria-hidden />
                    </Link>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>

        <ul data-reveal className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-sm text-white/70">
          {ribbon.map((x) => (
            <li key={x} className="flex items-center gap-1.5">
              <Check className="h-4 w-4 text-mk-pink" strokeWidth={3} aria-hidden /> {x}
            </li>
          ))}
        </ul>

        {hasPeople ? (
          <div className={`mt-16 grid gap-5 sm:mt-20 ${proof.founder && proof.contact ? "lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]" : "mx-auto max-w-3xl"}`}>
            {proof.founder ? <FounderCard f={proof.founder} /> : null}
            {proof.contact ? <ContactCard c={proof.contact} /> : null}
          </div>
        ) : null}

        <Testimonials items={proof.reviews} />
      </div>
    </section>
  )
}
