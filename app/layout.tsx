import type React from "react"
import type { Metadata, Viewport } from "next"
import { Inter, Noto_Kufi_Arabic, Noto_Sans_Arabic } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { Suspense } from "react"
import { Toaster } from "@/components/ui/sonner"
import { appUrl } from "@/server/env"
import { AnalyticsRoot } from "@/components/analytics/analytics-root"
import { metaPixelId } from "@/server/analytics/meta"
import "./globals.css"

/*
 * Direction B «بنكي» (Dec 21 2026, .audit/reports/design-system-b.md §3.1).
 * Light everywhere: no `dark` class on <html>.
 */

/** Text + UI everywhere. Variable wght; its latin subset covers English words in running text. */
const fontText = Noto_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-text",
  adjustFontFallback: true,
  preload: true,
})

/** Display: H1/H2, price labels, the wordmark. Two static weights only (bytes on mobile data). */
const fontKufi = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-kufi",
  // The automatic fallback is sized on Latin letters, which makes Arabic headings a third too narrow
  // and re-wraps them when the font arrives. globals.css has an Arabic one («Kufi Fallback»).
  adjustFontFallback: false,
  preload: true,
})

/** Numbers and Latin only, via the `.num` utility. No fallback face, so Arabic inside `.num` falls through to --font-text. */
const fontLatin = Inter({
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-latin",
  adjustFontFallback: false,
  preload: false,
})

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "جوميكسو | اعرف مين تبدأ معاهم البيع", template: "%s | جوميكسو" },
  description: "قولنا بتبيع إيه ولمين، وجوميكسو يجمعلك عملاء محتملين في مصر ببيانات التواصل المتاحة، في حملة واحدة منظمة.",
  openGraph: { type: "website", locale: "ar_EG", siteName: "جوميكسو" },
  icons: { icon: "/GWLogo.png", apple: "/GWLogo.png" },
}

export const viewport: Viewport = {
  // Light everywhere (owner, Dec 21 2026): site, funnel, app and admin.
  themeColor: "#FFFFFF",
  colorScheme: "light",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`${fontText.variable} ${fontKufi.variable} ${fontLatin.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <Suspense fallback={null}>{children}</Suspense>
        <Toaster dir="rtl" />
        {/* Vercel Web Analytics only exists on Vercel; elsewhere (Docker) its script 404s on every page. */}
        {process.env.VERCEL === "1" ? <Analytics /> : null}
        {/* Consent bar, consent-gated Meta Pixel and CTA tracking. */}
        <AnalyticsRoot pixelId={metaPixelId()} />
      </body>
    </html>
  )
}
