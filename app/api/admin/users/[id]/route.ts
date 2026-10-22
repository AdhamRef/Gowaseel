import { randomUUID } from "crypto"
import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { AppError } from "@/server/errors"
import { adminAdjustCredits, reconcileWallet } from "@/server/credits/wallet"
import { adminGrantEnrollment, adminRevokeEnrollment } from "@/server/course/service"
import { writeAudit } from "@/server/audit"

export const GET = route<{ id: string }>(async (_req, { id }) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  if (!/^[a-f0-9]{24}$/.test(id)) throw new AppError("NOT_FOUND", "غير موجود")
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true, accountStatus: true, createdAt: true, primaryIntent: true } })
  if (!user) throw new AppError("NOT_FOUND", "غير موجود")
  const [reconcile, ledger, orders, jobs, enrollments] = await Promise.all([
    reconcileWallet(id),
    prisma.creditTransaction.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.paymentOrder.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.searchJob.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, status: true, requestedCount: true, fulfilledCount: true, actualCharged: true, createdAt: true } }),
    prisma.courseEnrollment.findMany({ where: { userId: id } }),
  ])
  return json({ user, reconcile, ledger, orders, jobs, enrollments })
})

const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ADJUST_CREDITS"), amount: z.number().int().min(-1_000_000).max(1_000_000), reason: z.string().trim().min(5).max(500), orderId: z.string().optional() }),
  z.object({ action: z.literal("SET_STATUS"), status: z.enum(["ACTIVE", "SUSPENDED"]), reason: z.string().trim().min(3).max(500) }),
  z.object({ action: z.literal("GRANT_COURSE"), courseId: z.string().regex(/^[a-f0-9]{24}$/), reason: z.string().trim().min(3).max(500) }),
  z.object({ action: z.literal("REVOKE_COURSE"), courseId: z.string().regex(/^[a-f0-9]{24}$/), reason: z.string().trim().min(3).max(500) }),
])

/** Support actions. Credit adjustments are new ledger rows (never edits/deletes). */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const admin = await requireAdminUser()
  const a = action.parse(await req.json().catch(() => ({})))
  if (a.action === "ADJUST_CREDITS") {
    const r = await adminAdjustCredits({ userId: id, amount: a.amount, reason: a.orderId ? `${a.reason} (order ${a.orderId})` : a.reason, adminId: admin.id, idempotencyKey: `adjust:${randomUUID()}` })
    await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "User", entityId: id, action: "CREDITS_ADJUSTED", meta: { amount: a.amount, reason: a.reason, orderId: a.orderId ?? null } })
    return json({ transaction: r.transaction })
  }
  if (a.action === "SET_STATUS") {
    if (id === admin.id) throw new AppError("FORBIDDEN", "مينفعش تعلّق حسابك")
    await prisma.user.update({ where: { id }, data: { accountStatus: a.status } })
    await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "User", entityId: id, action: `USER_${a.status}`, meta: { reason: a.reason } })
    return json({ ok: true })
  }
  if (a.action === "GRANT_COURSE") return json({ enrollment: await adminGrantEnrollment(admin, id, a.courseId, a.reason) })
  return json({ enrollment: await adminRevokeEnrollment(admin, id, a.courseId, a.reason) })
})
