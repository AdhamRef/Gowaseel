import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { paymentQueueSummary } from "@/server/payments/alerts"
import { listUnpaidOrders, nextPendingOrderId, queueExtras, sendUnpaidReminders, usersById } from "@/server/payments/admin-queue"
import { writeAudit } from "@/server/audit"

const q = z.object({
  /** Phase 1: `recovery` = orders waiting for the transfer for 2 h+ (with wa.me follow-up links). */
  view: z.enum(["queue", "recovery"]).default("queue"),
  status: z.enum(["AWAITING_TRANSFER", "PENDING_REVIEW", "NEEDS_INFO", "APPROVED", "REJECTED", "EXPIRED", "CANCELLED"]).optional(),
  kind: z.enum(["CREDITS", "COURSE"]).optional(),
  flagged: z.enum(["true"]).optional(),
  q: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
})

const DECIDED = new Set(["APPROVED", "REJECTED", "EXPIRED", "CANCELLED"])

/** Manual Vodafone Cash review queue (oldest proof first) and the unpaid-order recovery list. */
export const GET = route(async (req) => {
  await requireAdminUser()
  const p = q.parse(Object.fromEntries(req.nextUrl.searchParams))
  const now = new Date()
  if (p.view === "recovery") return json(await listUnpaidOrders(now))

  const where = {
    ...(p.status ? { status: p.status } : { status: { in: ["PENDING_REVIEW" as const, "NEEDS_INFO" as const] } }),
    ...(p.kind ? { kind: p.kind } : {}),
    ...(p.flagged ? { flags: { isEmpty: false } } : {}),
    ...(p.q ? { reference: { contains: p.q.toUpperCase() } } : {}),
  }
  const [total, items, counts, summary, next] = await Promise.all([
    prisma.paymentOrder.count({ where }),
    // Open orders: FIFO by when the proof arrived (legacy orders without waitingSince sort by updatedAt).
    // Decided orders are history: newest first.
    prisma.paymentOrder.findMany({ where, orderBy: p.status && DECIDED.has(p.status) ? [{ updatedAt: "desc" }] : [{ waitingSince: "asc" }, { updatedAt: "asc" }], skip: (p.page - 1) * p.pageSize, take: p.pageSize }),
    prisma.paymentOrder.groupBy({ by: ["status"], _count: { _all: true } }),
    paymentQueueSummary(now),
    nextPendingOrderId(),
  ])
  const users = await usersById(items.map((i) => i.userId))
  const extras = await queueExtras(items, users, now)
  return json({
    total, page: p.page, pageSize: p.pageSize,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
    summary,
    nextPendingOrderId: next,
    items: items.map((o) => {
      const u = users.get(o.userId)
      return { ...o, user: u ? { id: u.id, name: u.name, email: u.email } : null, ...extras.get(o.id)! }
    }),
  })
})

const postBody = z.object({ action: z.literal("SEND_REMINDERS") })

/** Phase 1: send due unpaid-order reminder emails now (same job the worker runs hourly). Needs SMTP. */
export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  postBody.parse(await req.json().catch(() => ({})))
  const res = await sendUnpaidReminders(new Date())
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "PaymentOrder", entityId: "reminders", action: "PAYMENT_REMINDERS_SENT", meta: res })
  return json(res)
})
