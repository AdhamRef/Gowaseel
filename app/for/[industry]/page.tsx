import type { Metadata, Viewport } from "next"
import { cookies } from "next/headers"
import { EXP_COOKIE } from "@/server/analytics/events"
import { parseVariants } from "@/lib/experiments"
import { resolveProofPreview } from "@/server/public/social-proof"
import { notFound } from "next/navigation"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { BRAND, HERO_SUB, HERO_VARIANTS, LANDING_INDUSTRIES, getIndustry } from "@/content/copy"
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

/** White browser bar, like the rest of the product (light only). */
export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light" }

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const i = landing((await params).industry)
  if (!i) return {}
  const title = `${BRAND.ar} — ${i.label ?? i.seller}`
  const headline = i.heroLead && i.heroAccent ? `${i.heroLead} ${i.heroAccent}` : (i.headlineData ?? i.headline)
  const description = i.heroSub?.data ?? HERO_SUB.data
  return {
    title: { absolute: `${title} | ${BRAND.en}` },
    description,
    alternates: { canonical: `/for/${i.slug}` },
    openGraph: { title: headline, description, url: `/for/${i.slug}`, type: "website", locale: "ar_EG", siteName: BRAND.ar, images: ["/opengraph-image.png"] },
    twitter: { card: "summary_large_image", title: headline, description },
  }
}

/**
 * Ad landing page per seller audience (message match): the shared template
 * with this audience's short hero line, its own sub-headline and one-tap client
 * types (quick picks that fill the brief bar), and its use case preselected in /start.
 * The headline stays matched to the ad; only the arm's CTA wording (heroV4) applies.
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
        subheadline: caps.ai ? (i.heroSub?.ai ?? HERO_SUB.ai) : (i.heroSub?.data ?? HERO_SUB.data),
        quickPicks: i.quickPicks,
      }}
      ctaLabel={HERO_VARIANTS[v.heroV4 ?? "A"].cta}
      ctaHref={`/start?industry=${i.slug}`}
      proofPreview={await resolveProofPreview(sp.proof)}
    />
  )
}
