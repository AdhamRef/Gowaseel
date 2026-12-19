import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { HOME } from "@/content/copy"
import { MkHeading } from "./ui"

/**
 * Who it's for: one photo card per industry landing page (/for/[slug]).
 * Photos are free-licence stock (credited), illustration only — not customers.
 */
export function Audiences() {
  const a = HOME.audiences
  return (
    <section aria-labelledby="audiences-title" className="gw-cv relative isolate overflow-hidden bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <MkHeading id="audiences-title" eyebrow={a.eyebrow} title={a.headline} lead={a.lead} />
        <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
          {a.items.map((x, i) => (
            <li key={x.slug} data-reveal style={{ ["--reveal-i" as string]: i }} className="w-[80%] shrink-0 snap-start sm:w-auto">
              <Link
                href={`/for/${x.slug}`}
                data-cta="audience"
                className="group relative isolate flex h-[20rem] flex-col sm:h-[22rem] justify-end overflow-hidden rounded-3xl bg-mk-ink p-6 text-start shadow-[0_30px_60px_-35px_rgba(16,24,39,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2"
              >
                <img
                  src={x.photo}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                />
                <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b1a3c] via-[#0b1a3c]/60 to-transparent" />
                <h3 className="text-xl font-extrabold leading-8 text-white">{x.title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/80">{x.body}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-white">
                  {a.more}
                  <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p dir="ltr" className="mt-4 text-center text-[0.625rem] text-mk-muted">
          {a.credit}
        </p>
      </div>
    </section>
  )
}
