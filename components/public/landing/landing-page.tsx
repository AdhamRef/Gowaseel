import { PublicShell } from "@/components/public/sections"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { Faq } from "./faq"
import { FactsStrip, FinalCta } from "./final-cta"
import { Hero } from "./hero"
import { Highlights } from "./highlights"
import { LeadAnatomy } from "./lead-anatomy"
import { Pricing } from "./pricing"
import { StepJourney } from "./step-journey"
import { Trust } from "./trust"
import { UseCases } from "./use-cases"

/**
 * The V2 landing template shared by the homepage and the industry ad pages
 * (/for/[industry]): hero → highlights → how it works → product proof → use cases → trust
 * → pricing → FAQ → final CTA. Every claim is gated on `caps`.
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
        microcopy={caps.trial ? HOME.hero.microcopyTrial(caps.trialSize) : HOME.hero.microcopy}
        ai={caps.ai}
      />
      <FactsStrip caps={caps} />
      {/* <Highlights caps={caps} /> */}
      <StepJourney caps={caps} />
      <LeadAnatomy caps={caps} />
      <UseCases initial={useCase} />
      <Trust caps={caps} />
      <Pricing signedIn={signedIn} exportAllowed={caps.export} />
      <Faq caps={caps} />
      <FinalCta caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
    </PublicShell>
  )
}
