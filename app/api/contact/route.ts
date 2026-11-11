import { z } from "zod"
import { getSessionUser, json, parseJson, route } from "@/server/http"
import { prisma } from "@/server/db"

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
    const msg = await prisma.contactMessage.create({ data: { ...data, userId: user?.id } })
    return json({ ok: true, id: msg.id }, 201)
  },
  { rateLimit: { limit: 5, windowSeconds: 3600, key: "contact" } },
)
