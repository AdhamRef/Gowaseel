import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { HOME } from "@/content/copy"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { MkHeading, MkSection } from "./ui"

/**
 * Homepage pricing: the same receipts as /pricing (plans from content/plans.ts),
 * compact. The refund seal already sits in «اللي بيوصلك» right above, so it isn't
 * repeated. Undecided visitors are sent to the free plan first. Never reveal-
 * animated (#pricing is a NO_REVEAL scope); breathing room above (`breathe`).
 */
export async function Pricing({ ctaLabel, ctaHref = "/start" }: { ctaLabel: string; ctaHref?: string }) {
  const p = HOME.pricing
  return (
    <MkSection id="pricing" labelledBy="pricing-title" breathe>
      <MkHeading id="pricing-title" eyebrow={p.eyebrow} title={p.headline} reveal={false} />
      <PricingSection compact hideGuarantee />
      <div className="mx-auto mt-8 flex max-w-[60rem] flex-col items-center gap-4 rounded-xl bg-accent px-5 py-5 text-center sm:flex-row sm:justify-between sm:px-6 sm:text-start">
        <div>
          <p className="font-semibold text-accent-foreground">{p.unsure.title}</p>
          <p className="mt-0.5 text-meta text-accent-foreground/80">{p.unsure.body}</p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1 sm:items-end">
          <Link href={ctaHref} data-cta="pricing-free" className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
            {ctaLabel}
            <ArrowLeft className="size-4 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
          </Link>
          <Link href="/pricing" className="inline-flex min-h-11 items-center text-meta font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {p.all}
          </Link>
        </div>
      </div>
    </MkSection>
  )
}
