import Link from "next/link"
import { Check, Info } from "lucide-react"
import { HOME, PRICING } from "@/content/copy"
import { listEnabledPackages } from "@/server/payments/orders"
import { getConfig } from "@/server/config/adminConfig"
import { aiAvailability } from "@/server/ai/engine"
import { PackageCards, type PublicPackage } from "@/components/public/pricing/package-cards"
import { PRIMARY_CTA, Section, SectionHead } from "./ui"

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

/** Live packages (values always from CreditPackage), goal-framed (spec §7.9). */
export async function PricingSection({ ctaHref = "#try", signedIn = false }: { ctaHref?: string; signedIn?: boolean }) {
  const { packages, creditsPerRecord } = await loadPublicPackages()
  const shown = packages.slice(0, 3)
  const sellsAi = shown.some((p) => p.aiInsights > 0)
  return (
    <Section id="pricing" labelledBy="pricing-title" className="bg-[#640D5F]/5">
      <SectionHead id="pricing-title" title={HOME.pricing.headline} lead={sellsAi ? HOME.pricing.lead : PRICING.leadData} />
      {shown.length ? (
        <PackageCards packages={shown} creditsPerRecord={creditsPerRecord} signedIn={signedIn} visitorHref={ctaHref} />
      ) : (
        <p className="text-center">
          <Link href="/pricing" className={`${PRIMARY_CTA} px-8 py-4`}>
            شوف الباقات
          </Link>
        </p>
      )}
      <div className="mx-auto mt-10 max-w-4xl rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        <p className="flex items-center gap-2 text-sm font-bold text-zinc-800">
          <Info className="h-4 w-4 text-[#C2185B]" aria-hidden /> {PRICING.explainCredits.title}
        </p>
        <ul className="mt-3 grid gap-2 text-sm leading-7 text-gray-600 md:grid-cols-2">
          {[...PRICING.explainCredits.body, ...PRICING.policies.filter((x) => !PRICING.explainCredits.body.includes(x as never))].map((x) => (
            <li key={x} className="flex gap-2">
              <Check className="mt-1.5 h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={3} aria-hidden /> {x}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-center text-sm">
          <Link href="/pricing" className="font-semibold text-[#C2185B] underline-offset-2 hover:underline">
            كل تفاصيل الأسعار
          </Link>
        </p>
      </div>
    </Section>
  )
}
