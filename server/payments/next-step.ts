import { prisma } from "../db"
import { readReturnTo } from "../campaigns/resume"

/** How long after approval the "continue your campaign" prompt stays. */
export const RESUME_WINDOW_DAYS = 30
type OpenStatus = "AWAITING_TRANSFER" | "PENDING_REVIEW" | "NEEDS_INFO"

export interface PaymentNextSteps {
  /** Most recent order still needing the customer or under review. */
  openOrder: { id: string; reference: string; status: OpenStatus } | null
  /** Approved order bought from a campaign the customer hasn't started yet. */
  resume: { orderId: string; label: string; path: string; approvedAt: string } | null
}

/**
 * Read-only view used by the sidebar balance card, the dashboard and the
 * credits page (Phase 4). Never changes payment state.
 */
export async function getPaymentNextSteps(userId: string, now = new Date()): Promise<PaymentNextSteps> {
  const [open, approved] = await Promise.all([
    prisma.paymentOrder.findFirst({
      where: {
        userId,
        OR: [{ status: "AWAITING_TRANSFER", expiresAt: { gt: now } }, { status: { in: ["PENDING_REVIEW", "NEEDS_INFO"] } }],
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, reference: true, status: true },
    }),
    prisma.paymentOrder.findFirst({
      where: { userId, kind: "CREDITS", status: "APPROVED", approvedAt: { gte: new Date(now.getTime() - RESUME_WINDOW_DAYS * 86400_000) } },
      orderBy: { approvedAt: "desc" },
      select: { id: true, itemSnapshot: true, approvedAt: true },
    }),
  ])

  let resume: PaymentNextSteps["resume"] = null
  const target = approved ? readReturnTo(approved.itemSnapshot) : null
  if (approved?.approvedAt && target) {
    // Done once the customer started any paid campaign after the approval.
    const started = await prisma.searchJob.findFirst({ where: { userId, createdAt: { gte: approved.approvedAt }, mode: { not: "PREVIEW" } }, select: { id: true } })
    if (!started) resume = { orderId: approved.id, label: target.label, path: target.path, approvedAt: approved.approvedAt.toISOString() }
  }

  return {
    openOrder: open ? { id: open.id, reference: open.reference, status: open.status as OpenStatus } : null,
    resume,
  }
}
