import type { NextRequest } from "next/server"
import { z } from "zod"
import { json, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { getOwnedOrder } from "@/server/payments/orders"
import { createPaymobSession } from "@/server/payments/paymob"

const body = z.object({ orderId: z.string().regex(/^[a-f0-9]{24}$/) })

/** Open Paymob's hosted checkout for the customer's own card order. Returns the redirect URL only. */
export const POST = route(
  async (req: NextRequest) => {
    const user = await requireUser()
    const { orderId } = body.parse(await req.json().catch(() => ({})))
    const order = await getOwnedOrder(user.id, orderId)
    const buyer = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true, name: true, phone: true } })
    const { redirectUrl } = await createPaymobSession(order, { email: buyer.email, name: buyer.name, phone: buyer.phone })
    return json({ redirectUrl })
  },
  { rateLimit: { limit: 20, windowSeconds: 3600, key: "paymob-session" } },
)
