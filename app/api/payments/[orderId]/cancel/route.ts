import { json, requireUser, route } from "@/server/http"
import { cancelOrder } from "@/server/payments/orders"

export const POST = route<{ orderId: string }>(async (_req, { orderId }) => {
  const user = await requireUser()
  await cancelOrder(user.id, orderId)
  return json({ ok: true })
})
