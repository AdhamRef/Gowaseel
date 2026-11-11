import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { PLAN } from "@/content/copy"
import { FunnelShell } from "@/components/funnel/funnel-shell"
import { PlanView } from "@/components/funnel/plan-view"
import { PricingSection } from "@/components/public/pricing/pricing-section"
import { getPublicCapabilities } from "@/server/public/capabilities"

export const metadata: Metadata = { title: PLAN.reveal.eyebrow, robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

/** Strategy reveal for a saved plan (the plan itself is loaded client-side with the visitor's cookie/session). */
export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[a-f0-9]{24}$/.test(id)) notFound()
  const [session, caps] = await Promise.all([getServerSession(authOptions), getPublicCapabilities()])
  return (
    <FunnelShell>
      <div className="w-full max-w-6xl">
        <PlanView id={id} signedIn={!!session?.user} trialAvailable={caps.trial} editHref={`/start?plan=${id}`} pricing={<PricingSection planId={id} />} />
      </div>
    </FunnelShell>
  )
}
