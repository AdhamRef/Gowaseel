import { Fragment } from "react"
import { ArrowLeft, Check, Sparkles } from "lucide-react"
import { HOME } from "@/content/copy"
import { MkHeading, MkSection } from "./ui"

function CheckTile() {
  return (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-mk-tint text-mk-pink-ink ring-1 ring-inset ring-mk-pink/25">
      <Check className="h-4 w-4" strokeWidth={3} />
    </span>
  )
}

/**
 * The shift: the old way (small, gray, struck through like a receipt line, no
 * icons, no red) next to the Gomexo way (big, bold, on an elevated white panel
 * that carries about three times the visual weight). Desktop is one CSS grid so
 * each pair shares a row; phones get one card with the pairs stacked.
 */
export function Shift() {
  const s = HOME.shift
  return (
    <MkSection id="shift" labelledBy="shift-title" tone="canvas">
      <MkHeading id="shift-title" eyebrow={s.eyebrow} title={s.headline} />

      {/* Desktop */}
      <div className="relative mx-auto hidden lg:grid lg:grid-cols-[0.6fr_2.5rem_1.4fr]">
        {/* The elevated "now" panel spans the whole column; cells sit above it. */}
        <div aria-hidden className="col-start-3 row-span-5 row-start-1 rounded-[1.75rem] bg-white shadow-[0_40px_80px_-40px_rgba(16,24,39,0.35)] ring-1 ring-mk-line" />
        <p className="relative z-10 col-start-1 row-start-1 self-end pb-5 text-sm font-semibold text-mk-muted">{s.old}</p>
        <p className="relative z-10 col-start-3 row-start-1 px-10 pb-5 pt-9">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mk-plum px-3.5 py-1 text-sm font-bold text-white shadow-[0_8px_20px_-10px_rgba(59,103,214,0.9)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> {s.now}
          </span>
        </p>
        {s.rows.map((r, i) => (
          <Fragment key={r.now}>
            <p data-reveal style={{ gridRow: i + 2, ["--reveal-i" as string]: i }} className="relative z-10 col-start-1 flex items-center border-t border-mk-line py-7 text-sm text-mk-muted">
              <s className="gw-strike">{r.old}</s>
            </p>
            <span aria-hidden style={{ gridRow: i + 2 }} className="relative z-10 col-start-2 flex items-center justify-center text-mk-line">
              <ArrowLeft className="h-4 w-4" />
            </span>
            <p
              data-reveal
              style={{ gridRow: i + 2, ["--reveal-i" as string]: i }}
              className={`relative z-10 col-start-3 mx-10 flex items-center gap-4 py-7 text-lg font-bold leading-8 text-mk-ink ${i ? "border-t border-mk-line/70" : ""} ${i === s.rows.length - 1 ? "pb-10" : ""}`}
            >
              <CheckTile /> <span className="text-pretty">{r.now}</span>
            </p>
          </Fragment>
        ))}
      </div>

      {/* Phones and tablets */}
      <div className="mx-auto max-w-xl rounded-[1.5rem] bg-white p-5 shadow-[0_30px_60px_-35px_rgba(16,24,39,0.35)] ring-1 ring-mk-line sm:p-7 lg:hidden">
        <p className="flex items-center gap-2.5 text-xs font-semibold text-mk-muted">
          {s.old}
          <ArrowLeft className="h-3.5 w-3.5 text-mk-line" aria-hidden />
          <span className="inline-flex items-center gap-1 rounded-full bg-mk-plum px-2.5 py-0.5 font-bold text-white">
            <Sparkles className="h-3 w-3" aria-hidden /> {s.now}
          </span>
        </p>
        <ul className="mt-3 divide-y divide-mk-line">
          {s.rows.map((r, i) => (
            <li key={r.now} data-reveal style={{ ["--reveal-i" as string]: i }} className="py-4">
              <s className="gw-strike text-sm text-mk-muted">{r.old}</s>
              <p className="mt-2 flex items-start gap-3 text-base font-bold leading-7 text-mk-ink">
                <CheckTile /> <span className="text-pretty">{r.now}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      <p data-reveal className="mx-auto mt-10 flex w-fit items-center gap-2 rounded-full bg-mk-ink px-5 py-2.5 text-sm font-bold text-white shadow-[0_14px_30px_-16px_rgba(16,24,39,0.8)]">
        <Sparkles className="h-4 w-4 text-mk-pink" aria-hidden /> {s.result}
      </p>
    </MkSection>
  )
}
