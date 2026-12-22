import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { queueHealth } from "@/server/queue"
import { lastMonths, revenueByMonth, trend } from "@/server/insights"
import { paymentQueueSummary } from "@/server/payments/alerts"

const DAY = 86400_000

/** Admin home: KPIs with trends, 6-month revenue, review queue, recent activity. */
export const GET = route(async () => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const now = Date.now()
  const d7 = new Date(now - 7 * DAY)
  const d14 = new Date(now - 14 * DAY)
  const months = lastMonths(6)
  const [users, usersNew, usersPrev, delivered7, deliveredPrev, pending, needsInfo, series, queue, orders, audit, activeJobs, failed7] = await Promise.all([
    prisma.user.count({ where: { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] } }),
    prisma.user.count({ where: { createdAt: { gte: d7 } } }),
    prisma.user.count({ where: { createdAt: { gte: d14, lt: d7 } } }),
    prisma.searchResult.count({ where: { deliveredAt: { gte: d7 }, isDemo: false } }),
    prisma.searchResult.count({ where: { deliveredAt: { gte: d14, lt: d7 }, isDemo: false } }),
    prisma.paymentOrder.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.paymentOrder.count({ where: { status: "NEEDS_INFO" } }),
    revenueByMonth(months),
    queueHealth(),
    prisma.paymentOrder.findMany({
      where: { status: { in: ["PENDING_REVIEW", "NEEDS_INFO", "APPROVED", "REJECTED"] } },
      orderBy: [{ updatedAt: "desc" }],
      take: 6,
      select: { id: true, reference: true, kind: true, amountMinor: true, status: true, flags: true, updatedAt: true, userId: true },
    }),
    // Proof views stay in the full audit log; here they would push real events off the short list.
    prisma.auditLog.findMany({ where: { action: { not: "SCREENSHOT_VIEWED" } }, orderBy: { createdAt: "desc" }, take: 7, select: { id: true, action: true, entity: true, entityId: true, createdAt: true, byUser: { select: { name: true, email: true } } } }),
    prisma.searchJob.count({ where: { status: { in: ["QUEUED", "RUNNING"] } } }),
    prisma.searchJob.count({ where: { status: "FAILED", createdAt: { gte: d7 } } }),
  ])
  const paymentQueue = await paymentQueueSummary()
  const owners = await prisma.user.findMany({ where: { id: { in: [...new Set(orders.map((o) => o.userId))] } }, select: { id: true, name: true, email: true } })
  const byId = new Map(owners.map((u) => [u.id, u]))
  const revThis = series[series.length - 1]?.value ?? 0
  const revPrev = series[series.length - 2]?.value ?? 0
  return json({
    kpis: {
      revenueMonthMinor: revThis,
      revenueTrendMinor: trend(revThis, revPrev),
      users,
      usersTrend: trend(usersNew, usersPrev),
      delivered7d: delivered7,
      deliveredTrend: trend(delivered7, deliveredPrev),
      pendingPayments: pending,
      needsInfoPayments: needsInfo,
      activeJobs,
      failedJobs7d: failed7,
    },
    /** Phase 1: pending proofs + oldest waiting age (badge/inbox). */
    paymentQueue,
    series,
    queue,
    orders: orders.map((o) => ({ ...o, user: byId.get(o.userId) ?? null })),
    audit,
  })
})
