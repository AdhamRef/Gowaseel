import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { PLAN } from "@/content/copy"
import { PLANS, planCompanies } from "@/content/plans"
import { REFUND_TERMS } from "@/content/business"
import { FunnelShell } from "@/components/funnel/funnel-shell"
import { PlanView, type RevealPackage } from "@/components/funnel/plan-view"
import { getPublicCapabilities } from "@/server/public/capabilities"

export const metadata: Metadata = { title: PLAN.reveal.eyebrow, robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

/** The packages as the plan reveal shows them (current quantities, offer included while it is live). */
function revealPackages(): RevealPackage[] {
  return PLANS.map((p) => ({ key: p.key, name: p.name, priceEgp: p.priceEgp, clients: planCompanies(p), highlighted: p.highlighted, tagline: p.tagline, replacement: p.replacementGuarantee }))
}

/**
 * «كشف تقديري» — the plan reveal for a saved plan (the plan itself is loaded
 * client-side with the visitor's cookie/session). `?package=` (from /pricing or
 * an ad) pre-selects that package; otherwise the plan's own package, then the
 * coverage suggestion, then the recommended one — never the most expensive.
 */
export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  if (!/^[a-f0-9]{24}$/.test(id)) notFound()
  const raw = Array.isArray(sp.package) ? sp.package[0] : sp.package
  const initialPackageKey = PLANS.some((p) => p.key === raw) ? (raw as string) : null
  const [session, caps] = await Promise.all([getServerSession(authOptions), getPublicCapabilities()])
  return (
    <FunnelShell className="max-md:pb-32">
      <div className="w-full min-w-0 max-w-[72rem]">
        <PlanView id={id} signedIn={!!session?.user} trialAvailable={caps.trial} editHref={`/start?plan=${id}`} packages={revealPackages()} initialPackageKey={initialPackageKey} refundDays={REFUND_TERMS.unusedRefundDays} />
      </div>
    </FunnelShell>
  )
}
