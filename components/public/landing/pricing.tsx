import Link from "next/link"
import { HOME, PRICING } from "@/content/copy"
import { listEnabledPackages } from "@/server/payments/orders"
import { getConfig } from "@/server/config/adminConfig"
import { aiAvailability } from "@/server/ai/engine"
import { PackageCards, type PublicPackage } from "@/components/public/pricing/package-cards"
import { cn } from "@/lib/utils"
import { BTN_PRIMARY, MkHeading, MkSection } from "./ui"

/** Enabled packages as plain props for the client cards (values from CreditPackage). */
export async function loadPublicPackages(): Promise<{ packages: PublicPackage[]; creditsPerRecord: number; failed: boolean }> {
  try {
    const [rows, search, ai] = await Promise.all([listEnabledPackages(), getConfig("search"), aiAvailability()])
    // Never advertise analyses that can't run yet: while AI is off, public pages show data only.
    return {
      packages: rows.map((p) => ({
        key: p.key, name: p.name, priceMinor: p.priceMinor, credits: p.credits,
        aiInsights: ai.available ? p.aiInsights ?? 0 : 0, deepResearch: ai.available ? p.deepResearch ?? 0 : 0, exportAllowed: p.exportAllowed !== false,
      })),
      creditsPerRecord: search.creditsPerRecord,
      failed: false,
    }
  } catch {
    return { packages: [], creditsPerRecord: 1, failed: true }
  }
}

/**
 * Live packages (prices and quantities always from CreditPackage). Visitors go
 * to the campaign builder first; the cards highlight the package that fits
 * their saved campaign.
 */
export async function Pricing({ signedIn, exportAllowed }: { signedIn: boolean; exportAllowed: boolean }) {
  const { packages, creditsPerRecord } = await loadPublicPackages()
  // Export is only listed when the live source permits it.
  const shown = packages.slice(0, 3).map((p) => ({ ...p, exportAllowed: p.exportAllowed && exportAllowed }))
  const sellsAi = shown.some((p) => p.aiInsights > 0)
  return (
    <MkSection id="pricing" labelledBy="pricing-title" texture="dots">
      <MkHeading id="pricing-title" eyebrow={HOME.pricing.eyebrow} title={HOME.pricing.headline} lead={sellsAi ? HOME.pricing.lead : PRICING.leadData} />
      {shown.length ? (
        <PackageCards packages={shown} creditsPerRecord={creditsPerRecord} signedIn={signedIn} visitorHref="/start" />
      ) : (
        <p className="text-center">
          <Link href="/pricing" className={cn(BTN_PRIMARY, "h-12 px-8")}>
            شوف الباقات
          </Link>
        </p>
      )}
      <p className="mt-8 text-center text-sm">
        <Link href="/pricing" className="font-semibold text-mk-pink-ink underline-offset-4 hover:underline">
          {HOME.pricing.all}
        </Link>
      </p>
    </MkSection>
  )
}
