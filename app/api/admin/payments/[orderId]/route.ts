import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { approveOrder, getOrderForReview, rejectOrder, requestMoreInfo } from "@/server/payments/review"
import { nextPendingOrderId, queueExtras, usersById } from "@/server/payments/admin-queue"
import { prisma } from "@/server/db"
import { AppError } from "@/server/errors"

/** Review detail + Phase 1 extras (waiting time, proof thumbnail, expected amount, buyer WhatsApp link, next order). */
export const GET = route<{ orderId: string }>(async (_req, { orderId }) => {
  await requireAdminUser()
  const detail = await getOrderForReview(orderId)
  const order = await prisma.paymentOrder.findUniqueOrThrow({ where: { id: orderId } })
  const users = await usersById([order.userId])
  const [extras, next] = await Promise.all([queueExtras([order], users), nextPendingOrderId(orderId)])
  return json({ ...detail, queue: extras.get(orderId) ?? null, nextPendingOrderId: next })
})

const body = z.object({ action: z.enum(["APPROVE", "REJECT", "REQUEST_INFO"]), data: z.record(z.unknown()) })

/**
 * Review decision. APPROVE requires the full independent-verification
 * checklist + the verified amount (or `useExpectedAmount: true` for the
 * one-click «المبلغ مطابق»); fulfillment happens exactly once. Every
 * response carries `nextPendingOrderId` for "approve and next".
 */
export const POST = route<{ orderId: string }>(async (req, { orderId }) => {
  const admin = await requireAdminUser()
  if (!/^[a-f0-9]{24}$/.test(orderId)) throw new AppError("NOT_FOUND", "الطلب غير موجود")
  const b = body.parse(await req.json().catch(() => ({})))
  const order =
    b.action === "APPROVE" ? await approveOrder(admin, orderId, b.data)
      : b.action === "REJECT" ? await rejectOrder(admin, orderId, b.data)
        : await requestMoreInfo(admin, orderId, b.data)
  return json({ order: { id: order.id, status: order.status, fulfilledAt: order.fulfilledAt }, nextPendingOrderId: await nextPendingOrderId(orderId) })
})
