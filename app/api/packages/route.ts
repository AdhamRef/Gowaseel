import { json, route } from "@/server/http"
import { listEnabledPackages } from "@/server/payments/orders"
import { getConfig } from "@/server/config/adminConfig"
import { aiAvailability } from "@/server/ai/engine"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { paymobReady } from "@/server/payments/paymob"
import { buyerSupportInfo } from "@/server/payments/support"

/** Public catalog. Prices are configurable hypotheses, shown as-is. */
export const GET = route(async () => {
  const [packages, vc, search, ai, caps, card, support] = await Promise.all([listEnabledPackages(), getConfig("payments.vodafoneCash"), getConfig("search"), aiAvailability(), getPublicCapabilities(), paymobReady(), buyerSupportInfo(null)])
  return json({
    // Whether AI analyses can run right now (admin switch + server key). Marketing only promises them when true.
    aiAvailable: ai.available,
    checkoutEnabled: vc.enabled && !!vc.destinationNumber && !!vc.recipientName,
    // Card/wallet checkout (Paymob): only when the admin flag and every credential are set.
    cardEnabled: card,
    creditsPerRecord: search.creditsPerRecord,
    // Phase 1: trust details for the confirm-and-pay screen (null = not configured → hide). No wallet number before an order exists.
    support: { receiverName: support.receiverName, supportHours: support.supportHours, reviewWindowMinutes: support.reviewWindowMinutes, whatsappNumber: support.whatsappNumber, whatsappLink: support.whatsappLink },
    // A real-data free preview starts right after signup (the funnel promises it only when true).
    trial: { available: caps.trial, size: caps.trialSize },
    packages: packages.map((p) => ({
      key: p.key, name: p.name, description: p.description, priceMinor: p.priceMinor, currency: p.currency, credits: p.credits,
      aiInsights: p.aiInsights ?? 0, deepResearch: p.deepResearch ?? 0, exportAllowed: p.exportAllowed !== false,
    })),
  })
})
