import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { HOME } from "@/content/copy"
import { PLANS, offerLive } from "@/content/plans"
import { buttonVariants } from "@/components/ui/button"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { cn } from "@/components/public/cn"
import { MkHeading, MkSection } from "./ui"

const num = (n: number) => new Intl.NumberFormat("en-US").format(n)

/**
 * Homepage pricing: the same plans as /pricing (content/plans.ts) on
 * simple cards. The refund seal already sits in «اللي بيوصلك» right above, so it isn't
 * repeated. Undecided visitors are sent to the free plan first. Never reveal-
 * animated (#pricing is a NO_REVEAL scope); breathing room above (`breathe`).
 */
export async function Pricing({ ctaHref = "/start" }: { ctaHref?: string }) {
  const p = HOME.pricing
  const entry = PLANS[0]
  const first = { priceEgp: entry.priceEgp, count: offerLive() && entry.offerCompanies != null ? entry.offerCompanies : entry.regularCompanies }
  return (
    <MkSection id="pricing" labelledBy="pricing-title" breathe>
      <MkHeading id="pricing-title" eyebrow={p.eyebrow} title={p.headline} lead={`${p.from(num(first.priceEgp), num(first.count))} ${p.balance}`} reveal={false} />
      <PricingSection compact hideGuarantee />
      <div className="mx-auto mt-8 flex max-w-[44rem] flex-col items-center gap-4 rounded-xl bg-accent px-5 py-5 text-center sm:flex-row sm:justify-between sm:px-6 sm:text-start">
        <div>
          <p className="font-semibold text-accent-foreground">{p.unsure.title}</p>
          <p className="mt-0.5 text-meta text-accent-foreground/80">{p.unsure.body}</p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          <Link href={ctaHref} data-cta="pricing-free" className={cn(buttonVariants({ size: "lg" }), "group")}>
            {HOME.nav.cta}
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
