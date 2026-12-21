import { Check } from "lucide-react"
import { HOME } from "@/content/copy"
import { MkHeading, MkSection } from "./ui"

function CheckTile() {
  return (
    <span aria-hidden className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-mk-tint text-mk-pink-ink ring-1 ring-inset ring-mk-pink/25">
      <Check className="h-4 w-4" strokeWidth={3} />
    </span>
  )
}

/**
 * The shift (landing v4): a human photo on one side, and on the other the old
 * way (small, gray, struck through like a receipt line, no icons, no red) above
 * the Gomexo way (bold, with a check). The strikes draw as each row reveals.
 * The photo is free-licence stock (credited), illustration only — never a customer.
 */
export function Shift() {
  const s = HOME.shift
  return (
    <MkSection id="shift" labelledBy="shift-title" className="scroll-mt-24 py-20 lg:py-28">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
          <MkHeading id="shift-title" eyebrow={s.eyebrow} title={s.headline} align="start" />
          <ul className="divide-y divide-mk-line border-y border-mk-line">
            {s.rows.map((r, i) => (
              <li key={r.now} data-reveal style={{ ["--reveal-i" as string]: i }} className="py-5">
                <s className="gw-strike text-sm text-mk-muted">{r.old}</s>
                <p className="mt-2 flex items-start gap-3 text-base font-bold leading-8 text-mk-ink sm:text-lg">
                  <CheckTile /> <span className="text-pretty">{r.now}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* Photo: the first grid column (right side in RTL) from lg; under the list on phones. */}
        <figure data-reveal className="relative isolate mx-auto w-full max-w-[30rem] lg:order-first">
          <div aria-hidden className="absolute -bottom-5 -start-4 -z-10 h-28 w-28 rounded-full bg-[linear-gradient(150deg,#3B67D6,#16D3CA)] sm:h-44 sm:w-44 lg:-bottom-8 lg:-start-8 lg:h-56 lg:w-56" />
          <div aria-hidden className="absolute -bottom-16 -start-16 -z-10 hidden h-72 w-72 rounded-full ring-1 ring-mk-plum/15 sm:block" />
          <img
            src={s.photo.src}
            alt=""
            aria-hidden
            width={1100}
            height={619}
            loading="lazy"
            decoding="async"
            className="aspect-[16/10] w-full rounded-[1.5rem] object-cover object-[42%_40%] shadow-mk-float ring-1 ring-white/[0.07] sm:aspect-[4/3] lg:aspect-[5/4] lg:rounded-[1.75rem]"
          />
          <figcaption dir="ltr" className="mt-2 text-[0.625rem] text-mk-muted">
            {s.photo.credit}
          </figcaption>
        </figure>
      </div>
    </MkSection>
  )
}
