import { PublicShell } from "@/components/public/sections"
import { HOME } from "@/content/copy"
import type { PublicCapabilities } from "@/server/public/capabilities"
import { getSocialProof } from "@/server/public/social-proof"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { Faq } from "./faq"
import { FinalCta } from "./final-cta"
import { Hero, KeyFacts } from "./hero"
import { Shift } from "./pains"
import { Pricing } from "./pricing"
import { Reveal } from "./reveal"
import { Partners, PreviewBanner, ProofSection } from "./social-proof"
import { StepJourney } from "./step-journey"
import { StickyCta } from "./sticky-cta"
import { Value } from "./value"

/** Capability numbers come from the taxonomy itself: «+150» is 159 types floored to tens. */
const TYPES = Math.floor(CATEGORIES.length / 10) * 10
const GOVS = GOVERNORATES.length

/**
 * The landing template shared by the homepage and the industry ad pages
 * (/for/[industry]) — Direction B «بنكي» (design-system-b §7 WP2):
 * hero (brief bar + live statement + founder chip) → key facts → partners
 * (real only) → before/after → how it works → what arrives + what counts → proof
 * (real reviews only) → pricing (receipts) → FAQ (help centre) → the vault band,
 * plus the phone action bar. Bands alternate paper/canvas; one navy band (#final).
 * Every claim is gated on `caps`. One primary action: `ctaLabel` → `ctaHref` (/start).
 */
export async function LandingPage({
  caps,
  hero,
  ctaLabel,
  ctaHref = "/start",
  proofPreview = false,
}: {
  caps: PublicCapabilities
  hero: { lead: string; accent?: string; subheadline: string; quickPicks?: readonly string[]; eyebrow?: string }
  ctaLabel: string
  /** Builder entry; industry pages preselect their audience. */
  ctaHref?: string
  /** Preview mode: sample reviews, partners, founder and contact details, with a banner (lib/public/proof-preview.ts). */
  proofPreview?: boolean
}) {
  const proof = await getSocialProof(proofPreview)
  const anyMock = !!(proof.founder?.mock || proof.contact?.mock || proof.reviews.some((r) => r.mock) || proof.partners.some((p) => p.mock))
  return (
    <PublicShell>
      {proof.preview && anyMock ? <PreviewBanner /> : null}
      <Hero {...hero} ctaLabel={ctaLabel} ctaHref={ctaHref} trial={caps.trial ? HOME.hero.trial(caps.trialSize) : null} canExport={caps.export} />
      {/* Marks the hero's bottom edge: the phone action bar appears past it. */}
      <div id="hero-sentinel" aria-hidden />
      <section aria-label={HOME.facts.label} className="bg-background pb-12 pt-2 md:pb-16">
        <div className="container-page">
          <KeyFacts types={TYPES} governorates={GOVS} />
        </div>
      </section>
      <Partners items={proof.partners} />
      <Shift />
      <StepJourney caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Value caps={caps} />
      <ProofSection proof={proof} />
      <Pricing ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Faq caps={caps} contact={proof.contact} founder={proof.founder} />
      <FinalCta caps={caps} ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <StickyCta ctaLabel={ctaLabel} ctaHref={ctaHref} />
      <Reveal />
    </PublicShell>
  )
}
