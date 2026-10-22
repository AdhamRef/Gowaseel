import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"

const q = z.object({ q: z.string().trim().max(80).optional(), page: z.coerce.number().int().min(1).max(1000).default(1) })

export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const p = q.parse(Object.fromEntries(req.nextUrl.searchParams))
  const where = p.q ? { OR: [{ email: { contains: p.q, mode: "insensitive" as const } }, { name: { contains: p.q, mode: "insensitive" as const } }] } : {}
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (p.page - 1) * 25, take: 25, select: { id: true, name: true, email: true, role: true, accountStatus: true, createdAt: true, wallet: { select: { availableCredits: true, reservedCredits: true } } } }),
  ])
  return json({ total, page: p.page, items: users })
})
