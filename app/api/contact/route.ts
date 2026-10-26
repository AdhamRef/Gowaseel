import { z } from "zod"
import { getSessionUser, json, parseJson, route } from "@/server/http"
import { prisma } from "@/server/db"
import { snapshotPerks } from "@/server/payments/perks"

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  topic: z.enum(["GENERAL", "SUPPORT", "OPT_OUT", "PRIVACY", "PAYMENT_DISPUTE", "LEAD_REPLACEMENT"]),
  message: z.string().trim().min(5).max(4000),
})

/** Public contact / opt-out form. Opt-out requests are processed by an admin into the suppression list. */
export const POST = route(
  async (req) => {
    const data = await parseJson(req, schema)
    const user = await getSessionUser()
    // Priority support: any approved order whose plan included it (snapshotted at checkout).
    const orders = user ? await prisma.paymentOrder.findMany({ where: { userId: user.id, kind: "CREDITS", status: "APPROVED" }, select: { itemSnapshot: true }, take: 50 }) : []
    const priority = orders.some((o) => snapshotPerks(o.itemSnapshot).prioritySupport)
    const msg = await prisma.contactMessage.create({ data: { ...data, userId: user?.id, ...(priority ? { priority: true } : {}) } })
    return json({ ok: true, id: msg.id }, 201)
  },
  { rateLimit: { limit: 5, windowSeconds: 3600, key: "contact" } },
)
