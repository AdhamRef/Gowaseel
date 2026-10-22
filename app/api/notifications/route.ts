import { json, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"

export const GET = route(async () => {
  const user = await requireUser()
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 })
  return json({ items, unread: items.filter((n) => !n.readAt).length })
})
