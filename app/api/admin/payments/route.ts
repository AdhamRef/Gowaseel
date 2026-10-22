import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"

const q = z.object({
  status: z.enum(["AWAITING_TRANSFER", "PENDING_REVIEW", "NEEDS_INFO", "APPROVED", "REJECTED", "EXPIRED", "CANCELLED"]).optional(),
  kind: z.enum(["CREDITS", "COURSE"]).optional(),
  flagged: z.enum(["true"]).optional(),
  q: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
})

/** Manual Vodafone Cash review queue. */
export const GET = route(async (req) => {
  await requireAdminUser()
  const p = q.parse(Object.fromEntries(req.nextUrl.searchParams))
  const where = {
    ...(p.status ? { status: p.status } : { status: { in: ["PENDING_REVIEW" as const, "NEEDS_INFO" as const] } }),
    ...(p.kind ? { kind: p.kind } : {}),
    ...(p.flagged ? { flags: { isEmpty: false } } : {}),
    ...(p.q ? { reference: { contains: p.q.toUpperCase() } } : {}),
  }
  const [total, items, counts] = await Promise.all([
    prisma.paymentOrder.count({ where }),
    prisma.paymentOrder.findMany({ where, orderBy: { updatedAt: "asc" }, skip: (p.page - 1) * p.pageSize, take: p.pageSize }),
    prisma.paymentOrder.groupBy({ by: ["status"], _count: { _all: true } }),
  ])
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(items.map((i) => i.userId))] } }, select: { id: true, name: true, email: true } })
  const byId = new Map(users.map((u) => [u.id, u]))
  return json({
    total, page: p.page, pageSize: p.pageSize,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
    items: items.map((o) => ({ ...o, user: byId.get(o.userId) ?? null })),
  })
})
