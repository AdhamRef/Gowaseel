import { json, requireUser, route } from "@/server/http"
import { getOwnedOrder, presentOrderForUser } from "@/server/payments/orders"

export const GET = route<{ orderId: string }>(async (_req, { orderId }) => {
  const user = await requireUser()
  return json({ order: await presentOrderForUser(await getOwnedOrder(user.id, orderId)) })
})
