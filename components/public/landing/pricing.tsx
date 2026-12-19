import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { HOME } from "@/content/copy"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, MkHeading, MkSection } from "./ui"

/**
 * Homepage pricing: the same cards as /pricing (plans from content/plans.ts),
 * compact — cards and what the number means. The refund promise sits in the
 * trust band right above, so it isn't repeated here. Undecided visitors are
 * sent to the free plan first.
 */
export async function Pricing({ ctaLabel, ctaHref = "/start" }: { ctaLabel: string; ctaHref?: string }) {
  const p = HOME.pricing
  return (
    <MkSection id="pricing" labelledBy="pricing-title" className="bg-gradient-to-b from-white via-[#f4f7ff] to-white">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-40 -z-10 hidden h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-cta/10 blur-3xl sm:block" />
      <MkHeading id="pricing-title" eyebrow={p.eyebrow} title={p.headline} />
      <PricingSection compact hideGuarantee />
      <div data-reveal className="mx-auto mt-12 flex max-w-xl flex-col items-center gap-3 text-center">
        <p className="text-lg font-bold text-mk-ink">{p.unsure.title}</p>
        <p className="text-[0.9375rem] text-mk-body">{p.unsure.body}</p>
        <Link href={ctaHref} data-cta="pricing-free" className={cn(BTN_PRIMARY, "group mt-2 h-12 px-7 text-base")}>
          {ctaLabel}
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
        </Link>
        <p className="text-sm text-mk-muted">{HOME.hero.micro}</p>
        <Link href="/pricing" className="mt-2 text-sm font-semibold text-mk-pink-ink underline-offset-4 hover:underline">
          {p.all}
        </Link>
      </div>
    </MkSection>
  )
}
