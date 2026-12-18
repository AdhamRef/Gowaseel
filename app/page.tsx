import type { Metadata } from "next"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { cookies } from "next/headers"
import { EXP_COOKIE } from "@/server/analytics/events"
import { parseVariants } from "@/lib/experiments"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { BRAND, CTA_VARIANTS, HERO_VARIANTS } from "@/content/copy"
import { LandingPage } from "@/components/public/landing/landing-page"

// Packages and capabilities are read live (admin-editable).
export const dynamic = "force-dynamic"

const A = HERO_VARIANTS.A

export const metadata: Metadata = {
  // Short, searchable title; the full outcome headline goes to OG/Twitter.
  title: { absolute: `${BRAND.ar} — لاقي الشركات المناسبة لخدمتك في مصر | ${BRAND.en}` },
  description: A.subheadlineData,
  alternates: { canonical: "/" },
  openGraph: { title: A.headline, description: A.subheadlineData, url: "/", type: "website", locale: "ar_EG", siteName: BRAND.ar },
  twitter: { card: "summary_large_image", title: A.headline, description: A.subheadlineData },
}

/** Homepage (Gomexo V2). One journey: every primary CTA opens the campaign builder (/start). */
export default async function HomePage() {
  const [session, jar, caps] = await Promise.all([getServerSession(authOptions), cookies(), getPublicCapabilities()])
  // A/B (decision D8): variants assigned by the middleware cookie; control "A" when missing.
  const v = parseVariants(jar.get(EXP_COOKIE)?.value)
  const h = HERO_VARIANTS[v.headline ?? "A"]
  return (
    <LandingPage
      caps={caps}
      signedIn={!!session?.user}
      hero={{ lead: h.lead, accent: h.accent, subheadline: caps.ai ? h.subheadline : h.subheadlineData }}
      ctaLabel={CTA_VARIANTS[v.ctaCopy ?? "A"]}
    />
  )
}
