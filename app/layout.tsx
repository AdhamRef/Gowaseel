import type React from "react"
import type { Metadata, Viewport } from "next"
import { Cairo } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { Suspense } from "react"
import { Toaster } from "@/components/ui/sonner"
import { appUrl } from "@/server/env"
import { AnalyticsRoot } from "@/components/analytics/analytics-root"
import { metaPixelId } from "@/server/analytics/meta"
import "./globals.css"

const appFont = Cairo({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-app",
  fallback: ["system-ui", "sans-serif"],
})

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "جوميكسو | اعرف مين تبدأ معاهم البيع", template: "%s | جوميكسو" },
  description: "قولنا بتبيع إيه ومين عايز تستهدف، وجوميكسو يساعدك تلاقي شركات مناسبة في مصر، يجمع بيانات التواصل المتاحة، ويجهّز فكرة تبدأ بيها الكلام مع كل شركة.",
  openGraph: { type: "website", locale: "ar_EG", siteName: "جوميكسو" },
  icons: { icon: "/GWLogo.png", apple: "/GWLogo.png" },
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
}

const CTA_COLOR_SCRIPT = `try{var m=document.cookie.match(/(?:^|; )gw_exp=([^;]*)/);if(m&&("|"+decodeURIComponent(m[1])+"|").indexOf("|color:B|")>-1)document.documentElement.dataset.cta="B"}catch(e){}`

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={appFont.variable} suppressHydrationWarning>
      <head>
        {/* Button-colour experiment (lib/experiments.ts, "color"): set before first paint so there is no flash. */}
        <script dangerouslySetInnerHTML={{ __html: CTA_COLOR_SCRIPT }} />
      </head>
      <body className={appFont.className}>
        <Suspense fallback={null}>{children}</Suspense>
        <Toaster position="bottom-left" dir="rtl" theme="light" />
        {/* Vercel Web Analytics only exists on Vercel; elsewhere (Docker) its script 404s on every page. */}
        {process.env.VERCEL === "1" ? <Analytics /> : null}
        {/* Consent banner, consent-gated Meta Pixel and CTA tracking (Phase 6). */}
        <AnalyticsRoot pixelId={metaPixelId()} />
      </body>
    </html>
  )
}
