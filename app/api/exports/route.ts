import { json, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"

export const GET = route(async () => {
  const user = await requireUser()
  const items = await prisma.exportJob.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, format: true, status: true, rowCount: true, excludedCount: true, searchJobId: true, listId: true, expiresAt: true, createdAt: true },
  })
  return json({ items: items.map((e) => ({ ...e, expired: e.expiresAt < new Date() })) })
})
