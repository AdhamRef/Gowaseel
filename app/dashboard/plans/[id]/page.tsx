import { notFound } from "next/navigation"
import { PLAN } from "@/content/copy"
import { Page } from "@/components/kit"
import { PlanView } from "@/components/funnel/plan-view"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { getPublicCapabilities } from "@/server/public/capabilities"

export const metadata = { title: PLAN.reveal.eyebrow }

/** A saved plan inside the account: reopening never calls the AI. */
export default async function DashboardPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[a-f0-9]{24}$/.test(id)) notFound()
  const caps = await getPublicCapabilities()
  return (
    <Page>
      <PlanView id={id} signedIn trialAvailable={caps.trial} editHref={`/start?plan=${id}`} pricing={<PricingSection planId={id} />} />
    </Page>
  )
}
