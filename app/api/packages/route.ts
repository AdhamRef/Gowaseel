import { json, route } from "@/server/http"
import { listEnabledPackages } from "@/server/payments/orders"
import { getConfig } from "@/server/config/adminConfig"
import { aiAvailability } from "@/server/ai/engine"
import { getPublicCapabilities } from "@/server/public/capabilities"

/** Public catalog. Prices are configurable hypotheses, shown as-is. */
export const GET = route(async () => {
  const [packages, vc, search, ai, caps] = await Promise.all([listEnabledPackages(), getConfig("payments.vodafoneCash"), getConfig("search"), aiAvailability(), getPublicCapabilities()])
  return json({
    // Whether AI analyses can run right now (admin switch + server key). Marketing only promises them when true.
    aiAvailable: ai.available,
    checkoutEnabled: vc.enabled && !!vc.destinationNumber && !!vc.recipientName,
    creditsPerRecord: search.creditsPerRecord,
    // A real-data free preview starts right after signup (the funnel promises it only when true).
    trial: { available: caps.trial, size: caps.trialSize },
    packages: packages.map((p) => ({
      key: p.key, name: p.name, description: p.description, priceMinor: p.priceMinor, currency: p.currency, credits: p.credits,
      aiInsights: p.aiInsights ?? 0, deepResearch: p.deepResearch ?? 0, exportAllowed: p.exportAllowed !== false,
    })),
  })
})
