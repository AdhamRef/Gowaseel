import { PublicShell } from "@/components/public/sections"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { Audiences } from "./audiences"
import { Faq } from "./faq"
import { FinalCta } from "./final-cta"
import { Hero } from "./hero"
import { LeadAnatomy } from "./lead-anatomy"
import { Pains, TargetsStrip } from "./pains"
import { Pricing } from "./pricing"
import { Reveal } from "./reveal"
import { Partners, Testimonials } from "./social-proof"
import { StepJourney } from "./step-journey"
import { Trust } from "./trust"

/**
 * The landing template shared by the homepage and the industry ad pages
 * (/for/[industry]), ordered by the visitor's decision (docs/LANDING_CRO.md):
 * hero → business types → pain → cure → how it works → product proof (dark)
 * → who it's for → why you can rely on it → pricing → FAQ → final CTA.
 * Every claim is gated on `caps`. One primary action everywhere: `ctaLabel` → `ctaHref` (/start).
 */
export function LandingPage({
  caps,
  signedIn,
  hero,
  ctaLabel,
  ctaHref = "/start",
}: {
  caps: PublicCapabilities
  signedIn: boolean
  hero: { eyebrow?: string; lead: string; accent?: string; subheadline: string }
  ctaLabel: string
  /** Builder entry; industry pages preselect their audience. */
  ctaHref?: string
}) {
  const checks = caps.trial ? [HOME.hero.checkTrial(caps.trialSize), ...HOME.hero.checks] : HOME.hero.checks
  return (
    <PublicShell>
      <Hero {...hero} ctaLabel={ctaLabel} ctaHref={ctaHref} checks={checks} ai={caps.ai} />
      <TargetsStrip />
      <Partners />
      <Pains />
      <StepJourney caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <LeadAnatomy caps={caps} />
      <Audiences />
      <Trust caps={caps} />
      <Testimonials />
      <Pricing signedIn={signedIn} />
      <Faq caps={caps} />
      <FinalCta caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Reveal />
    </PublicShell>
  )
}
