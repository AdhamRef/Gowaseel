import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/server/db"
import { aiAvailability } from "@/server/ai/engine"
import { PLANS, offerLive } from "@/content/plans"
import { REFUND_TERMS } from "@/content/business"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { PricingTable, type PricingStats } from "./pricing-table"

/** Live trust numbers. Any failure just hides them (never a made-up fallback). */
async function liveStats(): Promise<PricingStats> {
  const [databaseCompanies, customers] = await Promise.all([
    prisma.business.count({ where: { isDemo: false, status: "ACTIVE" } }).catch(() => null),
    prisma.paymentOrder
      .findMany({ where: { status: "APPROVED" }, distinct: ["userId"], select: { userId: true } })
      .then((r) => r.length)
      .catch(() => null),
  ])
  return { databaseCompanies, customers }
}

/** Server wrapper: plans from content/plans.ts + live numbers → the client table. */
export async function PricingSection({
  planId = null,
  compact = false,
  hideGuarantee = false,
  paymentNote = null,
}: { planId?: string | null; compact?: boolean; hideGuarantee?: boolean; paymentNote?: string | null } = {}) {
  const [stats, session, ai, caps] = await Promise.all([liveStats(), getServerSession(authOptions), aiAvailability().catch(() => ({ available: false })), getPublicCapabilities()])
  return (
    <PricingTable
      plans={PLANS}
      offerOn={offerLive()}
      aiAvailable={ai.available}
      exportOn={caps.export}
      signedIn={!!session?.user}
      stats={stats}
      refundDays={REFUND_TERMS.unusedRefundDays}
      planId={planId}
      compact={compact}
      hideGuarantee={hideGuarantee}
      paymentNote={paymentNote}
    />
  )
}
