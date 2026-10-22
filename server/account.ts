import { randomBytes } from "crypto"
import { prisma } from "./db"
import { AppError } from "./errors"
import { writeAudit } from "./audit"

/** Personal data export (JSON) for the signed-in user. */
export async function exportAccountData(userId: string) {
  const [user, wallet, transactions, jobs, lists, orders, enrollments, notifications] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, createdAt: true, primaryIntent: true, role: true },
    }),
    prisma.wallet.findUnique({ where: { userId } }),
    prisma.creditTransaction.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.searchJob.findMany({ where: { userId }, select: { id: true, intent: true, mode: true, filters: true, requestedCount: true, fulfilledCount: true, actualCharged: true, status: true, createdAt: true } }),
    prisma.savedList.findMany({ where: { userId }, include: { items: { select: { searchResultId: true, createdAt: true } } } }),
    prisma.paymentOrder.findMany({ where: { userId }, select: { id: true, reference: true, kind: true, amountMinor: true, currency: true, status: true, createdAt: true, approvedAt: true } }),
    prisma.courseEnrollment.findMany({ where: { userId } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 500 }),
  ])
  await writeAudit({ actorId: userId, entity: "User", entityId: userId, action: "ACCOUNT_DATA_EXPORTED" })
  return { exportedAt: new Date().toISOString(), user, wallet, transactions, searchJobs: jobs, lists, paymentOrders: orders, enrollments, notifications }
}

/**
 * Account deletion: personal fields are erased and the account disabled.
 * Financial records (ledger, approved orders) are retained in pseudonymized
 * form where required for accounting/fraud obligations — see privacy policy.
 */
export async function deleteAccount(userId: string, confirmEmail: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) throw new AppError("NOT_FOUND", "الحساب غير موجود")
  if (user.email.toLowerCase() !== confirmEmail.trim().toLowerCase()) throw new AppError("VALIDATION_FAILED", "الإيميل للتأكيد مش مطابق")
  if (user.role === "ADMIN") throw new AppError("FORBIDDEN", "حساب الأدمن لازم يتنقل لحد تاني قبل الحذف")
  const tombstone = `deleted-${randomBytes(8).toString("hex")}@deleted.invalid`
  await prisma.$transaction([
    prisma.savedListItem.deleteMany({ where: { userId } }),
    prisma.savedList.deleteMany({ where: { userId } }),
    prisma.notification.deleteMany({ where: { userId } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.account.deleteMany({ where: { userId } }),
    prisma.manualPaymentSubmission.updateMany({ where: { userId }, data: { senderNumber: null } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        email: tombstone, name: null, image: null, phone: null, passwordHash: null, accountStatus: "DELETED", deletedAt: new Date(),
      },
    }),
  ])
  // Accounts created before the redesign may still carry the old onboarding
  // questionnaire fields (no longer in the schema): erase them as well.
  await prisma.$runCommandRaw({
    update: "users",
    updates: [{ q: { _id: { $oid: userId } }, u: { $unset: { company: "", position: "", industry: "", businessPhone: "", targetCustomers: "", coreProducts: "", monthlyBudgetRange: "", leadGoal: "", mainChallenge: "" } } }],
  })
  await writeAudit({ actorId: userId, entity: "User", entityId: userId, action: "ACCOUNT_DELETED" })
}
