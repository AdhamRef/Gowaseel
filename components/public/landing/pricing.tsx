import Link from "next/link"
import { HOME } from "@/content/copy"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { MkHeading, MkSection } from "./ui"

/**
 * Homepage pricing: the same table as /pricing (plans from content/plans.ts).
 * Props are kept for the landing page's call site.
 */
export async function Pricing(_props: { signedIn: boolean; exportAllowed: boolean }) {
  return (
    <MkSection id="pricing" labelledBy="pricing-title" texture="dots">
      <MkHeading id="pricing-title" eyebrow={HOME.pricing.eyebrow} title={HOME.pricing.headline} lead={HOME.pricing.lead} />
      <PricingSection />
      <p className="mt-10 text-center text-sm">
        <Link href="/pricing" className="font-semibold text-mk-pink-ink underline-offset-4 hover:underline">
          {HOME.pricing.all}
        </Link>
      </p>
    </MkSection>
  )
}
