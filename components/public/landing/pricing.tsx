import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { HOME } from "@/content/copy"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, MkHeading, MkSection } from "./ui"

/**
 * Homepage pricing (an inset sky panel): the same cards as /pricing (plans from
 * content/plans.ts), compact — cards and what the number means. The refund
 * promise sits in the trust section right above, so it isn't repeated here.
 * Undecided visitors are sent to the free plan first.
 */
export async function Pricing({ ctaLabel, ctaHref = "/start" }: { ctaLabel: string; ctaHref?: string }) {
  const p = HOME.pricing
  return (
    <MkSection id="pricing" labelledBy="pricing-title" framed surface="sky">
      <MkHeading id="pricing-title" eyebrow={p.eyebrow} title={p.headline} />
      <PricingSection compact hideGuarantee />
      <div
        data-reveal
        className="mx-auto mt-12 flex max-w-3xl flex-col items-center gap-5 rounded-[1.5rem] bg-card p-6 text-center shadow-mk-card ring-1 ring-mk-line sm:flex-row sm:justify-between sm:p-7 sm:text-start"
      >
        <div>
          <p className="text-lg font-bold text-mk-ink">{p.unsure.title}</p>
          <p className="mt-1 text-[0.9375rem] leading-7 text-mk-body">{p.unsure.body}</p>
        </div>
        <Link href={ctaHref} data-cta="pricing-free" className={cn(BTN_PRIMARY, "group h-12 shrink-0 px-7 text-base")}>
          {ctaLabel}
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
        </Link>
      </div>
      <p className="mt-4 text-center">
        <Link href="/pricing" className="text-sm font-semibold text-mk-plum underline-offset-4 hover:underline">
          {p.all}
        </Link>
      </p>
    </MkSection>
  )
}
