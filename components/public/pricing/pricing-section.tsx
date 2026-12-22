import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { aiAvailability } from "@/server/ai/engine"
import { PLANS, offerLive } from "@/content/plans"
import { REFUND_TERMS } from "@/content/business"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { PricingTable } from "./pricing-table"

/** Server wrapper: plans from content/plans.ts + what is live right now → the client table. */
export async function PricingSection({ placement = "pricing" }: { placement?: "home" | "pricing" } = {}) {
  const [session, ai, caps] = await Promise.all([getServerSession(authOptions), aiAvailability().catch(() => ({ available: false })), getPublicCapabilities()])
  return <PricingTable plans={PLANS} offerOn={offerLive()} aiAvailable={ai.available} exportOn={caps.export} signedIn={!!session?.user} refundDays={REFUND_TERMS.unusedRefundDays} placement={placement} />
}
