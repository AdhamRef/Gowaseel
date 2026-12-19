import type { Metadata, Viewport } from "next"
import { cookies } from "next/headers"
import { EXP_COOKIE } from "@/server/analytics/events"
import { parseVariants } from "@/lib/experiments"
import { isProofPreview } from "@/lib/public/proof-preview"
import { notFound } from "next/navigation"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { BRAND, CTA_VARIANTS, HERO_SUB, HERO_VARIANTS, LANDING_INDUSTRIES, getIndustry } from "@/content/copy"
import { LandingPage } from "@/components/public/landing/landing-page"

// Pricing and capabilities are read live.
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
  const title = `${BRAND.ar} — ${i.label ?? i.seller}`
  const headline = i.heroLead && i.heroAccent ? `${i.heroLead} ${i.heroAccent}` : (i.headlineData ?? i.headline)
  const description = HERO_SUB.data
  return {
    title: { absolute: `${title} | ${BRAND.en}` },
    description,
    alternates: { canonical: `/for/${i.slug}` },
    openGraph: { title: headline, description, url: `/for/${i.slug}`, type: "website", locale: "ar_EG", siteName: BRAND.ar },
    twitter: { card: "summary_large_image", title: headline, description },
  }
}

/** The browser bar matches the dark hero. */
export const viewport: Viewport = { themeColor: "#081333" }

/**
 * Ad landing page per seller audience (message match): the shared template
 * with this audience's short hero line and its use case preselected in /start.
 * Only the CTA experiment applies; the headline stays matched to the ad.
 */
export default async function IndustryLandingPage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const i = landing((await params).industry)
  if (!i) notFound()
  const [jar, caps, sp] = await Promise.all([cookies(), getPublicCapabilities(), searchParams])
  const v = parseVariants(jar.get(EXP_COOKIE)?.value)
  return (
    <LandingPage
      caps={caps}
      hero={{
        lead: i.heroLead ?? HERO_VARIANTS.A.lead,
        accent: i.heroAccent ?? HERO_VARIANTS.A.accent,
        subheadline: caps.ai ? HERO_SUB.ai : HERO_SUB.data,
      }}
      ctaLabel={CTA_VARIANTS[v.ctaV3 ?? "A"]}
      ctaHref={`/start?industry=${i.slug}`}
      proofPreview={isProofPreview(sp.proof)}
    />
  )
}
