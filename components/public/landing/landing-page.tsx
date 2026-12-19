import { PublicShell } from "@/components/public/sections"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { Faq } from "./faq"
import { FactsStrip, FinalCta } from "./final-cta"
import { Hero } from "./hero"
import { LeadAnatomy } from "./lead-anatomy"
import { Pricing } from "./pricing"
import { Reveal } from "./reveal"
import { Partners, Testimonials } from "./social-proof"
import { StepJourney } from "./step-journey"
import { StreetPhotos } from "./street-photos"
import { Trust } from "./trust"
import { UseCases } from "./use-cases"

/**
 * The landing template shared by the homepage and the industry ad pages
 * (/for/[industry]), ordered by the visitor's decision (docs/LANDING_CRO.md):
 * hero → facts → how it works → product proof → use cases → limits → pricing
 * → FAQ → final CTA. Each fact is explained fully once; every claim is gated on `caps`.
 * One primary action everywhere: `ctaLabel` → `ctaHref` (/start).
 */
export function LandingPage({
  caps,
  signedIn,
  hero,
  ctaLabel,
  ctaHref = "/start",
  useCase,
}: {
  caps: PublicCapabilities
  signedIn: boolean
  hero: { eyebrow?: string; lead: string; accent?: string; subheadline: string }
  ctaLabel: string
  /** Builder entry; industry pages preselect their audience. */
  ctaHref?: string
  /** Preselected use-case tab (industry pages). */
  useCase?: string
}) {
  return (
    <PublicShell>
      <Hero
        {...hero}
        ctaLabel={ctaLabel}
        ctaHref={ctaHref}
        microcopy={caps.trial ? HOME.hero.reassuranceTrial(caps.trialSize) : HOME.hero.reassurance}
        ai={caps.ai}
      />
      <Partners />
      <FactsStrip caps={caps} />
      <StreetPhotos />
      <StepJourney caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <LeadAnatomy caps={caps} />
      <UseCases initial={useCase} />
      <Trust caps={caps} />
      <Testimonials />
      <Pricing signedIn={signedIn} checkout={caps.checkout} />
      <Faq caps={caps} />
      <FinalCta caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Reveal />
    </PublicShell>
  )
}
