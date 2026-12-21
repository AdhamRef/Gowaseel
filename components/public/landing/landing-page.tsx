import { PublicShell } from "@/components/public/sections"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { getSocialProof } from "@/server/public/social-proof"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { Faq } from "./faq"
import { FinalCta } from "./final-cta"
import { Hero, NumbersBand } from "./hero"
import { Shift } from "./pains"
import { Pricing } from "./pricing"
import { Reveal } from "./reveal"
import { Partners, PreviewBanner } from "./social-proof"
import { StepJourney } from "./step-journey"
import { StickyCta } from "./sticky-cta"
import { Trust } from "./trust"

/** Capability numbers come from the taxonomy itself: «+150» is 159 types floored to tens. */
const TYPES = Math.floor(CATEGORIES.length / 10) * 10
const GOVS = GOVERNORATES.length

/**
 * The landing template shared by the homepage and the industry ad pages
 * (/for/[industry]), landing v5 — ALL DARK, like the rest of the product (docs/LANDING_CRO.md):
 * hero panel with the Egypt map + numbers rail (+ partners) → the shift (photo) → how it works
 * (panel) → promises + social proof → pricing (panel) → FAQ → final photo panel,
 * plus a sticky CTA on phones. No light bands. Every claim is gated on `caps`.
 * One primary action everywhere: `ctaLabel` → `ctaHref` (/start).
 */
export async function LandingPage({
  caps,
  hero,
  ctaLabel,
  ctaHref = "/start",
  proofPreview = false,
}: {
  caps: PublicCapabilities
  hero: { lead: string; accent?: string; subheadline: string }
  ctaLabel: string
  /** Builder entry; industry pages preselect their audience. */
  ctaHref?: string
  /** Preview mode: also show sample contact details and the preview banner (lib/public/proof-preview.ts). */
  proofPreview?: boolean
}) {
  const proof = await getSocialProof(proofPreview)
  const anyMock = !!(proof.founder?.mock || proof.contact?.mock || proof.reviews.some((r) => r.mock) || proof.partners.some((p) => p.mock))
  return (
    <PublicShell>
      {proof.preview && anyMock ? <PreviewBanner /> : null}
      <Hero
        badge={
          <>
            <span dir="ltr">+{TYPES}</span> {HOME.hero.badge.types} · {GOVS} {HOME.hero.badge.governorates}
          </>
        }
        {...hero}
        ctaLabel={ctaLabel}
        ctaHref={ctaHref}
        trial={caps.trial ? HOME.hero.trial(caps.trialSize) : null}
        exportOn={caps.export}
        ai={caps.ai}
      />
      {/* Marks the hero's bottom edge: the phone sticky CTA appears past it. */}
      <div id="hero-sentinel" aria-hidden />
      <NumbersBand types={TYPES} governorates={GOVS} />
      <Partners items={proof.partners} />
      <Shift />
      <StepJourney caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Trust proof={proof} />
      <Pricing ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Faq caps={caps} contact={proof.contact} />
      <FinalCta caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <StickyCta ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Reveal />
    </PublicShell>
  )
}
