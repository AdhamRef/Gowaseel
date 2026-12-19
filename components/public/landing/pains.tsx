import { ArrowDown, Check, Clock, FileWarning, PhoneOff, Repeat, X } from "lucide-react"
import type { ReactNode } from "react"
import { HOME } from "@/content/copy"
import { MkHeading } from "./ui"

const PAIN_ICONS: ReactNode[] = [<Clock key="c" />, <FileWarning key="f" />, <PhoneOff key="p" />, <Repeat key="r" />]

/** Endless strip of business types a campaign can target, right under the hero. */
export function TargetsStrip() {
  const t = HOME.targets
  const items = [...t.items, ...t.items]
  return (
    <div className="relative border-y border-mk-line bg-white py-5">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <p className="hidden shrink-0 text-sm font-bold text-mk-muted md:block">{t.label}</p>
        <p className="sr-only md:hidden">{t.label}</p>
        <div className="gw-marquee-mask min-w-0 flex-1 overflow-hidden">
          <ul className="gw-marquee flex w-max items-center gap-3" style={{ ["--marquee-s" as string]: "50s" }}>
            {items.map((x, i) => (
              <li
                key={`${x}-${i}`}
                aria-hidden={i >= t.items.length || undefined}
                className="whitespace-nowrap rounded-full border border-mk-line bg-mk-canvas px-4 py-2 text-sm font-semibold text-mk-ink"
              >
                {x}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** Pain → cure: what selling to businesses looks like by hand, and what changes with Gomexo. */
export function Pains() {
  const p = HOME.pains
  return (
    <section aria-labelledby="pains-title" className="gw-cv relative isolate overflow-hidden bg-mk-canvas px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div aria-hidden className="absolute -right-40 -top-40 -z-10 h-[30rem] w-[30rem] rounded-full bg-rose-200/30 blur-3xl" />
      <div aria-hidden className="absolute -bottom-40 -left-40 -z-10 h-[30rem] w-[30rem] rounded-full bg-emerald-200/30 blur-3xl" />
      <div className="mx-auto max-w-6xl">
        <MkHeading id="pains-title" eyebrow={p.eyebrow} title={p.headline} lead={p.lead} />
        <ul className="grid gap-5 sm:grid-cols-2 lg:gap-6">
          {p.items.map((x, i) => (
            <li key={x.pain} data-reveal style={{ ["--reveal-i" as string]: i }} className="gw-hover-lift overflow-hidden rounded-3xl border border-mk-line bg-white shadow-mk-card">
              <div className="flex gap-4 bg-gradient-to-l from-rose-50 to-white p-6 sm:p-7">
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 [&_svg]:h-5 [&_svg]:w-5">
                  {PAIN_ICONS[i]}
                </span>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold text-rose-600">
                    <X className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> {p.before}
                  </p>
                  <p className="mt-1.5 text-[0.9375rem] leading-7 text-mk-body">{x.pain}</p>
                </div>
              </div>
              <div className="relative flex gap-4 border-t border-dashed border-mk-line p-6 sm:p-7">
                <span aria-hidden className="absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border border-mk-line bg-white text-mk-muted">
                  <ArrowDown className="h-3.5 w-3.5" />
                </span>
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-[0_10px_20px_-10px_rgba(16,185,129,0.9)]">
                  <Check className="h-5 w-5" strokeWidth={3} />
                </span>
                <div>
                  <p className="text-xs font-bold text-emerald-700">{p.after}</p>
                  <p className="mt-1.5 text-base font-bold leading-7 text-mk-ink">{x.cure}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
