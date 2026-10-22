import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"

const q = z.object({ entity: z.string().max(60).optional(), action: z.string().max(60).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) })

export const GET = route(async (req) => {
  await requireAdminUser()
  const p = q.parse(Object.fromEntries(req.nextUrl.searchParams))
  const where = { ...(p.entity ? { entity: p.entity } : {}), ...(p.action ? { action: p.action } : {}) }
  const [total, items] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (p.page - 1) * 50, take: 50, include: { byUser: { select: { email: true, name: true } } } }),
  ])
  return json({ total, page: p.page, items })
})
