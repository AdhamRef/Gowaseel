import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"

const q = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
  status: z.enum(["QUEUED", "RUNNING", "PARTIAL", "COMPLETED", "FAILED", "CANCELLED"]).optional(),
})

export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const { page, pageSize, status } = q.parse(Object.fromEntries(req.nextUrl.searchParams))
  const where = status ? { status } : {}
  const [total, items] = await Promise.all([
    prisma.searchJob.count({ where }),
    prisma.searchJob.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, userId: true, intent: true, mode: true, filters: true, status: true, requestedCount: true, fulfilledCount: true, reservedCredits: true, actualCharged: true, releasedCredits: true, rawCount: true, duplicateCount: true, rejectedCount: true, costActualEgp: true, attempts: true, isDemo: true, errorCode: true, createdAt: true, finishedAt: true },
    }),
  ])
  return json({ total, page, pageSize, items })
})
