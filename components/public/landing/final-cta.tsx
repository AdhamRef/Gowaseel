import { Check } from "lucide-react"
import { HOME } from "@/content/copy"
import { Guilloche } from "@/components/brand/guilloche"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { BriefBar } from "./brief"

/**
 * The vault band — the page's ONE navy surface (`surface-ink`). A white guilloche
 * rosette, the closing headline, the same brief bar as the hero (pre-filled with
 * the visitor's pick) on white fields, and three true lines. #final is never
 * reveal-animated; the footer CTA hides while it exists (globals.css).
 */
export function FinalCta({ caps, ctaLabel, ctaHref = "/start" }: { caps: PublicCapabilities; ctaLabel: string; ctaHref?: string }) {
  const f = HOME.final
  const lines = [...(caps.trial ? [f.trial(caps.trialSize)] : []), ...f.chips].slice(0, 3)
  return (
    <section id="final" aria-labelledby="final-title" className="surface-ink final-stage relative isolate scroll-mt-20 overflow-hidden">
      <Guilloche variant="rosette" className="absolute start-1/2 top-1/2 -z-10 size-[46rem] -translate-y-1/2 translate-x-1/2 text-white/[0.07] lg:start-auto lg:-end-40 lg:translate-x-0" />
      <div className="container-page grid items-center gap-10 py-20 md:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-16">
        <div className="text-center lg:text-start">
          <h2 id="final-title" className="font-display text-h1 font-bold text-white md:text-display">
            {f.headline}
          </h2>
          <p className="mx-auto mt-4 max-w-[34rem] text-lead text-ink-muted lg:mx-0">{f.lead}</p>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 lg:justify-start">
            {lines.map((c) => (
              <li key={c} className="inline-flex items-center gap-1.5 text-meta font-medium text-ink-muted">
                <Check className="size-4 text-teal" strokeWidth={2.5} aria-hidden />
                {c}
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto w-full max-w-[27rem] rounded-3xl bg-white/10 p-4 shadow-xl ring-1 ring-inset ring-white/20">
          <BriefBar ctaLabel={ctaLabel} ctaHref={ctaHref} dataCta="final" fieldClassName="max-sm:gap-1.5 max-sm:px-3 border-transparent bg-white text-foreground [--muted-foreground:var(--subtle-foreground)] hover:bg-white" />
          <p className="mt-2.5 text-center text-meta text-ink-muted">{HOME.hero.picker.hint}</p>
        </div>
      </div>
    </section>
  )
}
