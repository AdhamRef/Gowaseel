import type { Metadata } from "next"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { cookies } from "next/headers"
import { EXP_COOKIE } from "@/server/analytics/events"
import { parseVariants } from "@/lib/experiments"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Check } from "lucide-react"
import { PublicShell } from "@/components/public/sections"
import { BRAND, FAQ, HOME, LANDING_INDUSTRIES, getIndustry } from "@/content/copy"
import { Hero } from "@/components/public/home/hero"
import { WorkflowCompare } from "@/components/public/home/workflow-compare"
import { MiniBuilder } from "@/components/public/home/mini-builder"
import { IndustryExample } from "@/components/public/home/industry-example"
import { HowItWorks } from "@/components/public/home/how-it-works"
import { ProductProof } from "@/components/public/home/product-proof"
import { PricingSection } from "@/components/public/home/pricing-section"
import { FaqSection } from "@/components/public/home/faq-section"
import { FinalCta } from "@/components/public/home/final-cta"
import { IndustryGrid } from "@/components/public/home/industry-grid"
import { Section, SectionHead } from "@/components/public/home/ui"

// Pricing reads live packages.
export const dynamic = "force-dynamic"

type Params = { industry: string }

function landing(slug: string) {
  const i = getIndustry(slug)
  return i && i.landing ? i : null
}

export function generateStaticParams() {
  return LANDING_INDUSTRIES.map((i) => ({ industry: i.slug }))
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const i = landing((await params).industry)
  if (!i) return {}
  const title = `${BRAND.ar} — ${i.seller}`
  return {
    title: { absolute: `${title} | ${BRAND.en}` },
    description: i.subheadline,
    alternates: { canonical: `/for/${i.slug}` },
    openGraph: { title: i.headline, description: i.subheadline, url: `/for/${i.slug}`, type: "website", locale: "ar_EG", siteName: BRAND.ar },
    twitter: { card: "summary_large_image", title: i.headline, description: i.subheadline },
  }
}

/**
 * Ad landing page per seller audience (spec §14): relevant headline, problem,
 * example and a CTA that preselects this audience — same truthful capabilities.
 */
export default async function IndustryLandingPage({ params }: { params: Promise<Params> }) {
  const i = landing((await params).industry)
  if (!i) notFound()
  const signedIn = !!(await getServerSession(authOptions))?.user
  // Landing pages keep their ad-matched headline; only the CTA experiment applies.
  const v = parseVariants((await cookies()).get(EXP_COOKIE)?.value)

  return (
    <PublicShell>
      <Hero ctaVariant={v.cta ?? "A"} badge={`لـ${i.seller}`} headline={i.headline} subheadline={i.subheadline} visual={<IndustryExample industry={i} />} />
      <WorkflowCompare problem={i.problem} />

      <Section labelledBy="benefits-title">
        <SectionHead id="benefits-title" title={`اللي هتاخده كـ${i.seller}`} />
        <ul className="grid gap-5 md:grid-cols-3">
          {i.benefits.map((b) => (
            <li key={b} className="flex gap-3 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#640D5F] to-[#EA2264] text-white">
                <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
              </span>
              <p className="text-[0.9375rem] leading-7 text-gray-700">{b}</p>
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-8 max-w-3xl rounded-2xl border border-gray-200 bg-gray-50 p-4 text-center text-sm leading-7 text-gray-600">{HOME.difference.factsVsAi}</p>
      </Section>

      <Section id="try" labelledBy="try-title" className="bg-[#640D5F]/[0.03]">
        <SectionHead id="try-title" eyebrow="من غير ما تعمل حساب" title="جهّز حملتك — المثال جاهز وتقدر تغيّره" lead={HOME.demo.lead} />
        <Suspense fallback={<div className="min-h-[24rem] rounded-3xl border border-gray-200 bg-white" aria-busy="true" />}>
          <MiniBuilder industry={i.slug} source="landing" />
        </Suspense>
      </Section>

      <HowItWorks />
      <ProductProof />
      <PricingSection signedIn={signedIn} />
      <FaqSection items={FAQ.filter((f) => ["intent", "contacts", "sending", "topup", "failure", "try"].includes(f.id))} />
      <IndustryGrid exclude={i.slug} />
      <FinalCta />
    </PublicShell>
  )
}
