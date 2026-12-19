import Link from "next/link"
import { ArrowLeft, PenLine } from "lucide-react"
import { HOME } from "@/content/copy"
import { MkHeading, MkSection } from "./ui"

/**
 * Who it's for: one photo card per industry landing page (/for/[slug]) plus a
 * catch-all that always goes to the plain builder, so nobody feels left out.
 * Photos are free-licence stock (credited), illustration only — not customers.
 */
export function Audiences() {
  const a = HOME.audiences
  return (
    <MkSection id="for" labelledBy="audiences-title" tone="canvas">
      <MkHeading id="audiences-title" eyebrow={a.eyebrow} title={a.headline} />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {a.items.map((x, i) => (
          <li key={x.slug} data-reveal style={{ ["--reveal-i" as string]: i }}>
            <Link
              href={`/for/${x.slug}`}
              data-cta="audience"
              className="group relative isolate flex h-44 flex-col justify-end overflow-hidden rounded-2xl bg-mk-ink p-4 text-start shadow-[0_30px_60px_-35px_rgba(16,24,39,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2 sm:h-64 sm:rounded-3xl sm:p-6 lg:h-72"
            >
              <img
                src={x.photo}
                alt=""
                aria-hidden
                loading="lazy"
                decoding="async"
                className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
              />
              <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b1a3c] via-[#0b1a3c]/55 to-transparent" />
              <h3 className="text-[0.9375rem] font-extrabold leading-6 text-white sm:text-xl sm:leading-8">{x.title}</h3>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-white/85 sm:mt-3 sm:text-sm">
                {a.more}
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/start"
        data-cta="audience-other"
        data-reveal
        className="group mt-3 flex items-center gap-4 rounded-2xl border-2 border-dashed border-mk-plum/25 bg-white p-5 text-start transition-colors hover:border-mk-plum/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2 sm:mt-5 sm:rounded-3xl sm:p-6"
      >
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-mk-plum/10 text-mk-plum">
          <PenLine className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-extrabold text-mk-ink">{a.other.title}</span>
          <span className="mt-0.5 block text-sm leading-6 text-mk-body sm:text-[0.9375rem]">{a.other.body}</span>
        </span>
        <ArrowLeft className="h-5 w-5 shrink-0 text-mk-plum transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
      </Link>
      <p dir="ltr" className="mt-4 text-center text-[0.625rem] text-mk-muted">
        {a.credit}
      </p>
    </MkSection>
  )
}
