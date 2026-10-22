import { z } from "zod"
import { json, parseJson, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"

const schema = z.object({ ids: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(100).optional() })

export const POST = route(async (req) => {
  const user = await requireUser()
  const { ids } = await parseJson(req, schema)
  const res = await prisma.notification.updateMany({
    where: { userId: user.id, OR: [{ readAt: null }, { readAt: { isSet: false } }], ...(ids?.length ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() },
  })
  return json({ updated: res.count })
})
