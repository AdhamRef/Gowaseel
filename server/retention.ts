import { prisma } from "./db"
import { getConfig } from "./config/adminConfig"
import { deleteObject } from "./storage"
import { expireStaleOrders } from "./payments/orders"
import { sendUnpaidReminders } from "./payments/admin-queue"
import { logger } from "./logger"

/**
 * Retention enforcement (run by the worker on a schedule). Retention/erasure
 * policy always wins over "keep raw evidence forever".
 *  - expired BusinessEvidence is deleted
 *  - display-restricted businesses past freshUntil have content cleared
 *    (only the stable id + external Place ID remain)
 *  - expired exports: file deleted, row marked EXPIRED
 *  - payment screenshots past retention (for settled orders) deleted
 *  - stale AWAITING_TRANSFER orders expire; old rate-limit buckets purged
 */
export async function runRetentionSweep(now = new Date()) {
  const stats: Record<string, number> = {}
  stats.evidenceDeleted = (await prisma.businessEvidence.deleteMany({ where: { expiresAt: { lt: now } } })).count

  const restricted = await prisma.business.findMany({
    where: { displayRestricted: true, freshUntil: { lt: now }, NOT: { displayName: "[انتهت صلاحية البيانات]" } },
    select: { id: true },
    take: 1000,
  })
  if (restricted.length) {
    await prisma.business.updateMany({
      where: { id: { in: restricted.map((b) => b.id) } },
      data: { displayName: "[انتهت صلاحية البيانات]", normalizedName: "", address: null, lat: null, lng: null, website: null, domain: null, phones: [], emails: [], socialLinks: [], reuseAllowed: false, exportAllowed: false },
    })
    await prisma.businessIdentifier.deleteMany({ where: { businessId: { in: restricted.map((b) => b.id) } } })
  }
  stats.restrictedCleared = restricted.length

  const exports = await prisma.exportJob.findMany({ where: { expiresAt: { lt: now }, status: "READY" }, take: 500 })
  for (const e of exports) {
    if (e.storageKey) await deleteObject(e.storageKey).catch((err) => logger.warn({ err, id: e.id }, "export delete failed"))
    await prisma.exportJob.update({ where: { id: e.id }, data: { status: "EXPIRED", storageKey: null } })
  }
  stats.exportsExpired = exports.length

  const vc = await getConfig("payments.vodafoneCash")
  const cutoff = new Date(now.getTime() - vc.screenshotRetentionDays * 86400_000)
  const subs = await prisma.manualPaymentSubmission.findMany({
    where: { OR: [{ screenshotDeletedAt: null }, { screenshotDeletedAt: { isSet: false } }], submittedAt: { lt: cutoff }, order: { status: { in: ["APPROVED", "REJECTED", "EXPIRED", "CANCELLED"] } } },
    select: { id: true, screenshotStorageKey: true },
    take: 500,
  })
  for (const s of subs) {
    await deleteObject(s.screenshotStorageKey).catch((err) => logger.warn({ err, id: s.id }, "screenshot delete failed"))
    await prisma.manualPaymentSubmission.update({ where: { id: s.id }, data: { screenshotDeletedAt: now, senderNumber: null } })
  }
  stats.screenshotsDeleted = subs.length

  stats.ordersExpired = await expireStaleOrders(now)
  // Phase 1: unpaid-order reminder emails (2 h / 24 h), only when SMTP works; never fails the sweep.
  stats.paymentRemindersSent = (await sendUnpaidReminders(now).catch((err) => {
    logger.warn({ err: err instanceof Error ? err.message : err }, "payment reminders failed")
    return { sent: 0 }
  })).sent
  stats.rateBucketsPurged = (await prisma.rateLimitBucket.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 3600_000) } } })).count
  logger.info(stats, "retention sweep")
  return stats
}
