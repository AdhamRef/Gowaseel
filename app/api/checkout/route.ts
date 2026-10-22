import { idempotencyKey, json, requireUser, route } from "@/server/http"
import { createCheckout, presentOrderForUser } from "@/server/payments/orders"
import { requestContext } from "@/server/analytics/ingest"

/** Creates a Vodafone Cash order. Amount is derived server-side; any client price is ignored. */
export const POST = route(async (req) => {
  const user = await requireUser()
  // Attribution + consent snapshot travels with the order (funnel filters, Meta Purchase consent).
  const ctx = requestContext((n) => req.cookies.get(n)?.value)
  const order = await createCheckout(user.id, await req.json().catch(() => ({})), idempotencyKey(req), { attribution: ctx.attribution, anonymousId: ctx.anonymousId })
  return json({ order: await presentOrderForUser(order) }, 201)
})
