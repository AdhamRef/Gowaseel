import { z } from "zod"
import { json, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"

const q = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1), pageSize: z.coerce.number().int().min(5).max(100).default(25) })

export const GET = route(async (req) => {
  const user = await requireUser()
  const { page, pageSize } = q.parse(Object.fromEntries(req.nextUrl.searchParams))
  const [total, items] = await Promise.all([
    prisma.creditTransaction.count({ where: { userId: user.id } }),
    prisma.creditTransaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, type: true, unit: true, amount: true, reservedDelta: true, availableAfter: true, reservedAfter: true, referenceType: true, referenceId: true, reason: true, createdAt: true },
    }),
  ])
  return json({ total, page, pageSize, items })
})
