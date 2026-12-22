import type { Metadata, Viewport } from "next"
import { resolveProofPreview } from "@/server/public/social-proof"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { BRAND, HERO_LIST, HERO_SUB } from "@/content/copy"
import { LandingPage } from "@/components/public/landing/landing-page"

// Packages and capabilities are read live (admin-editable).
export const dynamic = "force-dynamic"

/** White browser bar, like the rest of the product (light only). */
export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light" }

const A = HERO_LIST

export const metadata: Metadata = {
  // Short, searchable title; the full outcome headline goes to OG/Twitter.
  title: { absolute: `${BRAND.ar} — لاقي عملاء جداد لشغلك في مصر | ${BRAND.en}` },
  description: HERO_SUB.data,
  alternates: { canonical: "/" },
  openGraph: { title: A.headline, description: HERO_SUB.data, url: "/", type: "website", locale: "ar_EG", siteName: BRAND.ar },
  twitter: { card: "summary_large_image", title: A.headline, description: HERO_SUB.data },
}

/** Homepage (landing v6). One journey: every primary CTA opens the campaign builder (/start). */
export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [caps, sp] = await Promise.all([getPublicCapabilities(), searchParams])
  // heroV4 (headline A/B) is paused here: every visitor gets the client-list hero.
  const h = HERO_LIST
  return (
    <LandingPage
      caps={caps}
      hero={{ lead: h.lead, accent: h.accent, subheadline: caps.ai ? HERO_SUB.ai : HERO_SUB.data }}
      ctaLabel={h.cta}
      proofPreview={await resolveProofPreview(sp.proof)}
    />
  )
}
