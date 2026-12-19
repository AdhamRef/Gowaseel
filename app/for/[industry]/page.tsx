import type { Metadata } from "next"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { cookies } from "next/headers"
import { EXP_COOKIE } from "@/server/analytics/events"
import { parseVariants } from "@/lib/experiments"
import { notFound } from "next/navigation"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { BRAND, CTA_VARIANTS, HOME, LANDING_INDUSTRIES, getIndustry } from "@/content/copy"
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
  const title = `${BRAND.ar} — ${i.seller}`
  const headline = i.headlineData ?? i.headline
  const description = i.subheadlineData ?? i.subheadline
  return {
    title: { absolute: `${title} | ${BRAND.en}` },
    description,
    alternates: { canonical: `/for/${i.slug}` },
    openGraph: { title: headline, description, url: `/for/${i.slug}`, type: "website", locale: "ar_EG", siteName: BRAND.ar },
    twitter: { card: "summary_large_image", title: headline, description },
  }
}

/**
 * Ad landing page per seller audience (message match): the shared V2 template
 * with this audience's headline and its use case preselected. Only the CTA
 * experiment applies; the headline stays matched to the ad.
 */
export default async function IndustryLandingPage({ params }: { params: Promise<Params> }) {
  const i = landing((await params).industry)
  if (!i) notFound()
  const [session, jar, caps] = await Promise.all([getServerSession(authOptions), cookies(), getPublicCapabilities()])
  const v = parseVariants(jar.get(EXP_COOKIE)?.value)
  return (
    <LandingPage
      caps={caps}
      signedIn={!!session?.user}
      hero={{
        eyebrow: HOME.audiences.items.find((a) => a.slug === i.slug)?.title ?? `لـ${i.seller}`,
        lead: caps.ai ? i.headline : i.headlineData ?? i.headline,
        subheadline: caps.ai ? i.subheadline : i.subheadlineData ?? i.subheadline,
      }}
      ctaLabel={CTA_VARIANTS[v.ctaCopy ?? "A"]}
      ctaHref={`/start?industry=${i.slug}`}
    />
  )
}
