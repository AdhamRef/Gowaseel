import { notFound } from "next/navigation"
import { PLAN } from "@/content/copy"
import { PLANS, planCompanies } from "@/content/plans"
import { REFUND_TERMS } from "@/content/business"
import { Page } from "@/components/kit"
import { PlanView, type RevealPackage } from "@/components/funnel/plan-view"
import { getPublicCapabilities } from "@/server/public/capabilities"

export const metadata = { title: PLAN.reveal.eyebrow }

/** The packages exactly as the public plan reveal shows them (current quantities, offer included while live). */
function revealPackages(): RevealPackage[] {
  return PLANS.map((p) => ({ key: p.key, name: p.name, priceEgp: p.priceEgp, clients: planCompanies(p), highlighted: p.highlighted, tagline: p.tagline, replacement: p.replacementGuarantee }))
}

/**
 * A saved plan inside the account: the same «كشف تقديري» as /start/plan/[id]
 * (coverage band, masked samples, receipt). Reopening never calls the AI.
 * `?package=` pre-selects a package; otherwise the plan's own one — never the priciest.
 */
export default async function DashboardPlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  if (!/^[a-f0-9]{24}$/.test(id)) notFound()
  const raw = Array.isArray(sp.package) ? sp.package[0] : sp.package
  const initialPackageKey = PLANS.some((p) => p.key === raw) ? (raw as string) : null
  const caps = await getPublicCapabilities()
  return (
    <Page>
      <PlanView
        id={id}
        signedIn
        trialAvailable={caps.trial}
        editHref={`/start?plan=${id}`}
        packages={revealPackages()}
        initialPackageKey={initialPackageKey}
        refundDays={REFUND_TERMS.unusedRefundDays}
      />
    </Page>
  )
}
