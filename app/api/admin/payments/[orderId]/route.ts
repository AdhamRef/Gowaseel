import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { approveOrder, getOrderForReview, rejectOrder, requestMoreInfo } from "@/server/payments/review"
import { AppError } from "@/server/errors"

export const GET = route<{ orderId: string }>(async (_req, { orderId }) => {
  await requireAdminUser()
  return json(await getOrderForReview(orderId))
})

const body = z.object({ action: z.enum(["APPROVE", "REJECT", "REQUEST_INFO"]), data: z.record(z.unknown()) })

/**
 * Review decision. APPROVE requires the full independent-verification
 * checklist + verified amount; fulfillment happens exactly once.
 */
export const POST = route<{ orderId: string }>(async (req, { orderId }) => {
  const admin = await requireAdminUser()
  if (!/^[a-f0-9]{24}$/.test(orderId)) throw new AppError("NOT_FOUND", "الطلب غير موجود")
  const b = body.parse(await req.json().catch(() => ({})))
  const order =
    b.action === "APPROVE" ? await approveOrder(admin, orderId, b.data)
      : b.action === "REJECT" ? await rejectOrder(admin, orderId, b.data)
        : await requestMoreInfo(admin, orderId, b.data)
  return json({ order: { id: order.id, status: order.status, fulfilledAt: order.fulfilledAt } })
})
