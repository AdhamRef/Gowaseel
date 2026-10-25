import { z } from "zod"
import { clientIp, idempotencyKey, json, requireUser, route } from "@/server/http"
import { createSearchJob } from "@/server/search/service"
import { enforceRateLimit } from "@/server/ratelimit"
import { prisma } from "@/server/db"
import { parseCampaignOptions } from "@/server/campaigns/options"

const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(5).max(50).default(20),
  status: z.enum(["QUEUED", "RUNNING", "PARTIAL", "COMPLETED", "FAILED", "CANCELLED"]).optional(),
})

export const GET = route(async (req) => {
  const user = await requireUser()
  const { page, pageSize, status } = listQuery.parse(Object.fromEntries(req.nextUrl.searchParams))
  const where = { userId: user.id, ...(status ? { status } : {}) }
  const [total, items] = await Promise.all([
    prisma.searchJob.count({ where }),
    prisma.searchJob.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, intent: true, mode: true, filters: true, productMode: true, campaignName: true, aiStatus: true, aiDelivered: true, requestedCount: true, fulfilledCount: true, estimatedCost: true, actualCharged: true, releasedCredits: true, status: true, progress: true, isDemo: true, errorCode: true, createdAt: true, finishedAt: true },
    }),
  ])
  return json({ total, page, pageSize, items })
})

/** Create a search job. Requires an Idempotency-Key header; retries return the same job. */
export const POST = route(async (req) => {
  const user = await requireUser()
  const key = idempotencyKey(req)
  await enforceRateLimit(`search-create:${user.id}`, 20, 3600)
  const body = await req.json().catch(() => ({}))
  const job = await createSearchJob(user.id, body, key, parseCampaignOptions(body), { ip: clientIp(req) })
  return json({ job: { id: job.id, status: job.status, reservedCredits: job.reservedCredits, isDemo: job.isDemo } }, 201)
})
