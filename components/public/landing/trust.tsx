import type { ReactNode } from "react"
import { Database, Handshake, Headphones, Infinity as InfinityIcon, ReceiptText, RotateCcw, ShieldCheck } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"

type Key = keyof typeof HOME.assurance.items

const ICONS: Record<Key, ReactNode> = {
  charge: <ReceiptText />,
  expiry: <InfinityIcon />,
  refund: <RotateCcw />,
  source: <Database />,
  own: <Handshake />,
  support: <Headphones />,
}

/**
 * Why a first-time buyer can rely on Gomexo: six true commitments (billing,
 * no expiry, refund, data source, you own the outreach, Arabic support) next
 * to a photo of someone calling a client. The hard limits live in the FAQ.
 */
export function Trust({ caps }: { caps: PublicCapabilities }) {
  const t = HOME.assurance
  const items = (Object.keys(t.items) as Key[]).map((k) => {
    const it = t.items[k]
    const body = k === "own" && caps.export ? t.items.own.export : it.body
    return { k, title: it.title, body }
  })
  return (
    <section id="trust" aria-labelledby="trust-title" className="gw-cv relative isolate scroll-mt-20 overflow-hidden bg-mk-canvas px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16">
        {/* Copy (first in DOM → right side in RTL) */}
        <div>
          <div data-reveal>
            <p className="text-sm font-bold tracking-wide text-mk-plum">{t.eyebrow}</p>
            <h2 id="trust-title" className="mt-3 text-[1.875rem] font-extrabold leading-[1.35] text-mk-ink sm:text-[2.5rem]">
              {t.headline}
            </h2>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {items.map((x, i) => (
              <li key={x.k} data-reveal style={{ ["--reveal-i" as string]: i }} className="gw-hover-lift rounded-3xl border border-mk-line bg-white p-5 shadow-mk-card sm:p-6">
                <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cta to-mk-plum text-white shadow-[0_10px_22px_-10px_rgba(59,103,214,0.8)] [&_svg]:h-5 [&_svg]:w-5">
                  {ICONS[x.k]}
                </span>
                <h3 className="mt-4 font-bold text-mk-ink">{x.title}</h3>
                <p className="mt-1.5 text-sm leading-7 text-mk-body">{x.body}</p>
              </li>
            ))}
          </ul>

          <p className="mt-6 flex items-start gap-2 text-sm leading-6 text-mk-muted">
            <Database className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {caps.sources.length ? t.source(caps.sources.join(" و")) : t.sourceFallback}
          </p>
        </div>

        {/* Photo (free-licence stock, illustration only) */}
        <figure data-reveal style={{ ["--reveal-i" as string]: 1 }} className="relative order-first mx-auto w-full max-w-md lg:order-none lg:max-w-none">
          <div aria-hidden className="absolute -inset-4 -z-10 -rotate-3 rounded-[2.25rem] bg-gradient-to-br from-cta/25 to-mk-pink/25" />
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_40px_80px_-40px_rgba(16,24,39,0.55)] lg:aspect-[4/5]">
            <img src={t.photo.src} alt={t.photo.alt} loading="lazy" decoding="async" className="gw-kenburns h-full w-full object-cover object-[30%_center]" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            <span dir="ltr" className="absolute bottom-3 left-4 text-[0.625rem] text-white/70">
              {t.photo.credit}
            </span>
          </div>
          <figcaption className="animate-float absolute -bottom-5 right-4 flex items-center gap-2.5 rounded-2xl border border-white/70 bg-white/95 px-4 py-3 text-sm font-bold text-mk-ink shadow-mk-frame backdrop-blur sm:right-6">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden /> {t.badge}
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
