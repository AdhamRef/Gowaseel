import { json, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { ORDER_STATUS_LABELS_AR } from "@/server/payments/orders"

export const GET = route(async () => {
  const user = await requireUser()
  const orders = await prisma.paymentOrder.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, reference: true, kind: true, itemSnapshot: true, amountMinor: true, currency: true, creditsQuantity: true, includedCourseCredits: true, status: true, expiresAt: true, createdAt: true, approvedAt: true },
  })
  return json({ items: orders.map((o) => ({ ...o, statusLabel: ORDER_STATUS_LABELS_AR[o.status] })) })
})
