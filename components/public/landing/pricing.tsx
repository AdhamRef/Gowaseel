import Link from "next/link"
import { HOME } from "@/content/copy"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { MkHeading, MkSection } from "./ui"

/**
 * Homepage pricing: the same cards as /pricing (plans from content/plans.ts),
 * compact — cards, what the number means, refund, and one payment line.
 * The library strip and trust bar stay on /pricing.
 */
export async function Pricing({ checkout }: { signedIn: boolean; checkout: boolean }) {
  return (
    <MkSection id="pricing" labelledBy="pricing-title" texture="dots">
      <MkHeading id="pricing-title" eyebrow={HOME.pricing.eyebrow} title={HOME.pricing.headline} lead={HOME.pricing.lead} />
      <PricingSection compact paymentNote={checkout ? HOME.pricing.payment : null} />
      <p className="mt-8 text-center text-sm">
        <Link href="/pricing" className="font-semibold text-mk-pink-ink underline-offset-4 hover:underline">
          {HOME.pricing.all}
        </Link>
      </p>
    </MkSection>
  )
}
