import { MapPin, Store } from "lucide-react"
import { HOME } from "@/content/copy"
import { MkHeading } from "./ui"

/**
 * "Alive" section: real photos of Egyptian storefronts drifting by, with the
 * business type and area on each, then a strip of target business types.
 * Labelled as illustration (not customers, not claimed to be in our data);
 * photo credits are shown. Motion is CSS-only and stops for reduced motion.
 */
export function StreetPhotos() {
  const s = HOME.streets
  const photos = [...s.photos, ...s.photos]
  return (
    <section aria-labelledby="streets-title" className="gw-cv relative isolate overflow-hidden bg-white py-16 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8" data-reveal>
        <MkHeading id="streets-title" eyebrow={s.eyebrow} title={s.headline} lead={s.lead} />
      </div>

      {/* Photo strip */}
      <div className="gw-marquee-mask overflow-hidden">
        <ul className="gw-marquee flex w-max gap-5 px-2.5" style={{ ["--marquee-s" as string]: "55s" }}>
          {photos.map((p, i) => (
            <li
              key={`${p.src}-${i}`}
              aria-hidden={i >= s.photos.length || undefined}
              className="group relative h-72 w-56 shrink-0 overflow-hidden rounded-[1.75rem] bg-mk-canvas shadow-mk-card ring-1 ring-black/5 sm:h-80 sm:w-64"
            >
              <img
                src={p.src}
                alt={i < s.photos.length ? `${p.type} — ${p.area}` : ""}
                loading="lazy"
                decoding="async"
                width={720}
                height={900}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
              />
              <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
              <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5 text-start">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-mk-ink shadow-sm">
                  <Store className="h-3.5 w-3.5 text-mk-plum" aria-hidden /> {p.type}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-white/90">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> {p.area}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Business types (reverse direction) */}
      <div className="gw-marquee-mask mt-8 overflow-hidden" aria-hidden>
        <ul className="gw-marquee flex w-max gap-3 px-1.5 [animation-direction:reverse]" style={{ ["--marquee-s" as string]: "40s" }}>
          {[...s.types, ...s.types].map((t, i) => (
            <li key={`${t}-${i}`} className="shrink-0 rounded-full border border-mk-line bg-white px-4 py-2 text-sm font-semibold text-mk-body shadow-sm">
              {t}
            </li>
          ))}
        </ul>
      </div>

      <p className="mx-auto mt-6 max-w-3xl px-4 text-center text-xs leading-6 text-mk-muted">
        {s.caption}
        <span dir="ltr" className="mt-1 block">
          {s.credit}
        </span>
      </p>
    </section>
  )
}
