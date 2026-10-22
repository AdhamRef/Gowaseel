import Link from "next/link"
import { Check, Rocket } from "lucide-react"
import { HOME } from "@/content/copy"
import { PRIMARY_CTA } from "./ui"

/** Final CTA (spec §7.11). */
export function FinalCta({ ctaHref = "#try", headline = HOME.final.headline, body = HOME.final.body }: { ctaHref?: string; headline?: string; body?: string }) {
  const f = HOME.final
  return (
    <section aria-labelledby="cta-title" className="gw-cv relative isolate overflow-hidden bg-gradient-to-r from-[#F78D60]/20 to-[#EA2264]/20 px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
      <div aria-hidden className="gw-dot-pattern absolute inset-0 -z-10 opacity-40 [mask-image:radial-gradient(60vw_circle_at_center,black,transparent)]" />
      <div className="mx-auto max-w-4xl space-y-7 text-center">
        <h2 id="cta-title" className="text-[1.75rem] font-bold leading-tight text-zinc-800 sm:text-4xl lg:text-5xl">
          {headline}
        </h2>
        <p className="mx-auto max-w-2xl text-lg leading-8 text-gray-600 sm:text-xl">{body}</p>
        <Link href={ctaHref} data-cta="final" className={`${PRIMARY_CTA} px-10 py-4 text-lg sm:text-xl`}>
          <Rocket className="h-6 w-6" aria-hidden /> {f.cta}
        </Link>
        <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-gray-600">
          {f.reassurance.map((r) => (
            <li key={r} className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-emerald-600" strokeWidth={3} aria-hidden /> {r}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
