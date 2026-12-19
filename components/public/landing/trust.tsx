import { Check, Database, MapPin, X } from "lucide-react"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"

/**
 * The ONE full explanation of what a buyer gets and what Gomexo never
 * promises, plus where the data comes from. Commercial terms (charging,
 * expiry, payment) live in the facts strip and the pricing note — not here.
 * Every claim is gated on a live capability. Split layout: photo on one side.
 */
export function Trust({ caps }: { caps: PublicCapabilities }) {
  const t = HOME.limits
  const g = t.get.items
  const get = [g.companies, g.contacts, g.tracking, ...(caps.export ? [g.export] : []), ...(caps.ai ? [g.ai] : [])]
  return (
    <section id="trust" aria-labelledby="trust-title" className="gw-cv relative isolate scroll-mt-20 overflow-hidden bg-mk-canvas px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
        {/* Copy (first in DOM → right side in RTL) */}
        <div>
          <div data-reveal>
            <p className="text-sm font-bold tracking-wide text-mk-plum">{t.eyebrow}</p>
            <h2 id="trust-title" className="mt-3 text-[1.875rem] font-extrabold leading-[1.35] text-mk-ink sm:text-[2.25rem]">
              {t.headline}
            </h2>
          </div>

          <div className="mt-10 space-y-4">
            <div data-reveal className="rounded-3xl border border-mk-line bg-white p-6 shadow-mk-card sm:p-7">
              <h3 className="flex items-center gap-2.5 font-bold text-mk-ink">
                <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
                {t.get.title}
              </h3>
              <ul className="mt-4 grid gap-3 text-[0.9375rem] leading-7 text-mk-ink sm:grid-cols-2 sm:gap-x-6">
                {get.map((x) => (
                  <li key={x} className="flex gap-2.5">
                    <Check className="mt-1.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={3} aria-hidden />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div data-reveal style={{ ["--reveal-i" as string]: 1 }} className="rounded-3xl border border-mk-line bg-white/60 p-6 sm:p-7">
              <h3 className="flex items-center gap-2.5 font-bold text-mk-ink">
                <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-mk-ink/5 text-mk-muted">
                  <X className="h-4 w-4" strokeWidth={3} />
                </span>
                {t.noPromise.title}
              </h3>
              <ul className="mt-4 space-y-3 text-[0.9375rem] leading-7 text-mk-body">
                {t.noPromise.items.map((x) => (
                  <li key={x} className="flex gap-2.5">
                    <X className="mt-1.5 h-4 w-4 shrink-0 text-mk-muted" strokeWidth={2.5} aria-hidden />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="mt-6 flex items-start gap-2 text-sm leading-6 text-mk-muted">
            <Database className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {caps.sources.length ? t.source(caps.sources.join(" و")) : t.sourceFallback}
          </p>
        </div>

        {/* Photo (illustrative storefront, Unsplash License) */}
        <figure data-reveal style={{ ["--reveal-i" as string]: 1 }} className="relative order-first mx-auto w-full max-w-md lg:order-none lg:max-w-none">
          <div aria-hidden className="absolute -inset-4 -z-10 rotate-3 rounded-[2.25rem] bg-gradient-to-br from-cta/25 to-mk-pink/25" />
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_40px_80px_-40px_rgba(16,24,39,0.55)] lg:aspect-[4/5]">
            <img src={t.photo.src} alt={t.photo.alt} loading="lazy" decoding="async" className="gw-kenburns h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-mk-ink shadow-sm">
                <MapPin className="h-3.5 w-3.5 text-mk-plum" aria-hidden /> {t.photo.caption}
              </span>
              <span dir="ltr" className="text-[0.625rem] text-white/70">
                {t.photo.credit}
              </span>
            </figcaption>
          </div>
        </figure>
      </div>
    </section>
  )
}
