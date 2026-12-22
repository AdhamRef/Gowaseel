import { Check } from "lucide-react"
import { HOME } from "@/content/copy"
import { MkHeading, MkSection } from "./ui"

/**
 * Before / after — one composite statement, not three identical cards. Each row:
 * the old way as a quiet struck-through gray line (no red, nothing negative), and
 * the Gomexo way bold with a green check. The strike draws once as the row reveals
 * (`gw-strike`, reduced-motion safe). Pains in the customer's own words (MESSAGING.md).
 */
export function Shift() {
  const s = HOME.shift
  return (
    <MkSection id="shift" labelledBy="shift-title" tone="canvas">
      <MkHeading id="shift-title" eyebrow={s.eyebrow} title={s.headline} />
      <div className="mx-auto mt-12 max-w-[60rem] overflow-hidden rounded-xl border bg-card shadow-card">
        <div aria-hidden className="hidden grid-cols-2 border-b bg-canvas text-meta font-semibold md:grid">
          <span className="px-6 py-3 text-subtle-foreground">{s.oldLabel}</span>
          <span className="border-s px-6 py-3 text-primary">{s.nowLabel}</span>
        </div>
        <ul className="divide-y">
          {s.rows.map((r, i) => (
            <li key={r.now} data-reveal style={{ ["--reveal-i" as string]: i }} className="group grid md:grid-cols-2">
              <p className="flex items-start gap-3 px-5 pb-1 pt-5 text-body text-subtle-foreground md:px-6 md:py-6">
                <span className="num mt-0.5 shrink-0 text-meta font-semibold">0{i + 1}</span>
                <span className="sr-only">{s.oldLabel}: </span>
                <s className="gw-strike decoration-subtle-foreground/70">{r.old}</s>
              </p>
              <p className="flex items-start gap-3 px-5 pb-5 pt-2 font-semibold text-foreground md:border-s md:px-6 md:py-6">
                <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                  <Check className="size-4" strokeWidth={2.5} />
                </span>
                <span>
                  <span className="sr-only">{s.nowLabel}: </span>
                  {r.now}
                </span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </MkSection>
  )
}
