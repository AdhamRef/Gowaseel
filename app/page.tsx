import type { Metadata } from "next"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { cookies } from "next/headers"
import { EXP_COOKIE } from "@/server/analytics/events"
import { parseVariants } from "@/lib/experiments"
import { Suspense } from "react"
import { PublicShell } from "@/components/public/sections"
import { BRAND, HERO_VARIANTS, HOME } from "@/content/copy"
import { Hero } from "@/components/public/home/hero"
import { WorkflowCompare } from "@/components/public/home/workflow-compare"
import { MiniBuilder } from "@/components/public/home/mini-builder"
import { Difference } from "@/components/public/home/difference"
import { BeforeAfter } from "@/components/public/home/before-after"
import { IndustryGrid } from "@/components/public/home/industry-grid"
import { HowItWorks } from "@/components/public/home/how-it-works"
import { ProductProof } from "@/components/public/home/product-proof"
import { PricingSection } from "@/components/public/home/pricing-section"
import { FaqSection } from "@/components/public/home/faq-section"
import { FinalCta } from "@/components/public/home/final-cta"
import { Section, SectionHead } from "@/components/public/home/ui"

// Packages are read live from the database (admin-editable prices).
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: { absolute: `${BRAND.ar} — اعرف مين تبدأ معاهم البيع | ${BRAND.en}` },
  description: HERO_VARIANTS.A.subheadline,
  alternates: { canonical: "/" },
  openGraph: { title: HERO_VARIANTS.A.headline, description: HERO_VARIANTS.A.subheadline, url: "/", type: "website", locale: "ar_EG", siteName: BRAND.ar },
  twitter: { card: "summary_large_image", title: HERO_VARIANTS.A.headline, description: HERO_VARIANTS.A.subheadline },
}

/**
 * Homepage sales story (spec §7): hero → problem → try it → difference →
 * before/after → industries → how → proof → pricing → FAQ → final CTA.
 * One primary CTA everywhere: the mini builder (#try), which hands off to
 * signup + the campaign builder with the answers preserved.
 */
export default async function HomePage() {
  const signedIn = !!(await getServerSession(authOptions))?.user
  // A/B (decision D8): variants assigned by the middleware cookie; control "A" when missing.
  const v = parseVariants((await cookies()).get(EXP_COOKIE)?.value)
  return (
    <PublicShell>
      <Hero variant={v.hero ?? "A"} ctaVariant={v.cta ?? "A"} />
      <WorkflowCompare />
      <Section id="try" labelledBy="try-title">
        <SectionHead id="try-title" eyebrow="من غير ما تعمل حساب" title={HOME.demo.headline} lead={HOME.demo.lead} />
        <Suspense fallback={<div className="min-h-[24rem] rounded-3xl border border-gray-200 bg-white" aria-busy="true" />}>
          <MiniBuilder source="home" />
        </Suspense>
      </Section>
      <Difference />
      <BeforeAfter />
      <IndustryGrid />
      <HowItWorks />
      <ProductProof />
      <PricingSection signedIn={signedIn} />
      <FaqSection />
      <FinalCta />
    </PublicShell>
  )
}
