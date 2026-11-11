import type { NextRequest } from "next/server"
import { json, route } from "@/server/http"
import { handlePaymobWebhook } from "@/server/payments/paymob"
import { approveGatewayPayment } from "@/server/payments/review"

/**
 * Paymob transaction callback. The ONLY place a card/wallet payment becomes
 * paid: signature-verified, deduplicated, amount-checked, then settled with
 * the same exactly-once transaction as a manual approval.
 */
export const POST = route(async (req: NextRequest) => {
  const payload = await req.json().catch(() => null)
  const hmac = req.nextUrl.searchParams.get("hmac")
  const outcome = await handlePaymobWebhook(payload, hmac, approveGatewayPayment)
  // 200 for every handled outcome (incl. duplicates) so the gateway stops retrying.
  return json({ ok: true, result: outcome.result })
})
