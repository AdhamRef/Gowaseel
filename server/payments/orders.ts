import { randomBytes } from "crypto"
import { paymobReady } from "./paymob"
import type { PaymentOrder, Prisma } from "@prisma/client"
import { z } from "zod"
import { prisma, withTransaction, isUniqueViolation } from "../db"
import { AppError } from "../errors"
import { getConfig } from "../config/adminConfig"
import { writeAudit } from "../audit"
import { enforceRateLimit } from "../ratelimit"
import { putObject, randomKey } from "../storage"
import { normalizeEgyptPhone } from "../normalize/phone"
import { validatePaymentScreenshot } from "./image"
import { sanitizeReturnTo } from "../campaigns/resume"
import { trackServer } from "../analytics/ingest"
import { catalog, catalogPackage, planPerksSnapshot } from "./plans"
import { notifyAdminsOfProof } from "./alerts"
import { buyerSupportInfo } from "./support"
import { planSummary } from "../plans/summary"
import { logger } from "../logger"

/** Attribution + consent snapshot captured from the checkout request (Phase 6). */
export interface CheckoutContext {
  attribution?: Record<string, unknown> | null
  anonymousId?: string | null
}

export const checkoutSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("CREDITS"),
    packageKey: z.string().min(1).max(64),
    /** Campaign to reopen after approval (builder URL + label); invalid targets are dropped. */
    returnTo: z.unknown().optional(),
    /** Saved audience plan to execute once the payment is confirmed (must be owned and not already paid). */
    audiencePlanId: z.string().regex(/^[a-f0-9]{24}$/).optional().nullable(),
    /** VODAFONE_CASH (manual review, default) or PAYMOB (card/wallet, confirmed by the signed webhook only). */
    gateway: z.enum(["VODAFONE_CASH", "PAYMOB"]).optional(),
  }),
  z.object({ kind: z.literal("COURSE"), courseSlug: z.string().min(1).max(64) }),
])

export const proofFieldsSchema = z.object({
  senderNumber: z.string().trim().max(20).optional().nullable(),
  customerReference: z.string().trim().max(64).optional().nullable(),
})

export const ORDER_STATUS_LABELS_AR: Record<string, string> = {
  AWAITING_TRANSFER: "مستني التحويل",
  PENDING_REVIEW: "تحت المراجعة",
  NEEDS_INFO: "محتاجين معلومات إضافية",
  APPROVED: "اتفعّل",
  REJECTED: "اترفض",
  EXPIRED: "انتهت صلاحيته",
  CANCELLED: "اتلغى",
}

function newReference() {
  // Unambiguous characters for reading over the phone.
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
  const bytes = randomBytes(8)
  return `GW-${[...bytes].map((b) => alphabet[b % alphabet.length]).join("")}`
}

export function maskWalletNumber(n: string) {
  const d = n.replace(/\D/g, "")
  return d.length > 4 ? `${"•".repeat(d.length - 4)}${d.slice(-4)}` : "••••"
}

/** The plan catalog (content/plans.ts) with the quantities that apply right now. */
export async function listEnabledPackages() {
  return catalog()
}

/**
 * Create a Vodafone Cash order. Price/credits come ONLY from the server-side
 * catalog; the destination wallet, recipient and instructions are
 * snapshotted so later admin edits cannot change an existing order.
 */
export async function createCheckout(userId: string, input: unknown, clientKey: string, ctx: CheckoutContext = {}): Promise<PaymentOrder> {
  const req = checkoutSchema.parse(input)
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(clientKey)) throw new AppError("VALIDATION_FAILED", "Idempotency-Key غير صالح")
  const idempotencyKey = `${userId}:checkout:${clientKey}`
  const existing = await prisma.paymentOrder.findUnique({ where: { idempotencyKey } })
  if (existing) return existing

  const viaGateway = req.kind === "CREDITS" && req.gateway === "PAYMOB"
  const vcConfig = await getConfig("payments.vodafoneCash")
  if (viaGateway) {
    if (!(await paymobReady())) throw new AppError("PAYMENT_GATEWAY_DISABLED", "الدفع بالكارت مش متاح دلوقتي. تقدر تدفع بفودافون كاش.")
  } else if (!vcConfig.enabled || !vcConfig.destinationNumber || !vcConfig.recipientName) {
    throw new AppError("CHECKOUT_DISABLED", "الدفع متوقف مؤقتًا. تواصل معانا لو محتاج مساعدة.")
  }
  // Gateway orders carry no wallet details: the gateway's signed callback is the only proof of payment.
  const vc = viaGateway
    ? { ...vcConfig, destinationNumber: "PAYMOB", recipientName: "PAYMOB", instructionsAr: "الدفع بالكارت أو المحفظة عن طريق بوابة الدفع.", orderExpiryHours: 24 }
    : vcConfig
  await enforceRateLimit(`checkout:${userId}`, 10, 3600)

  const returnTo = req.kind === "CREDITS" ? sanitizeReturnTo(req.returnTo) : null
  let data: Omit<Prisma.PaymentOrderUncheckedCreateInput, "reference" | "idempotencyKey" | "fulfillmentIdempotencyKey" | "userId" | "expiresAt" | "destinationNumberSnapshot" | "recipientNameSnapshot" | "instructionsSnapshot">
  if (req.kind === "CREDITS") {
    const pkg = catalogPackage(req.packageKey)
    if (!pkg) throw new AppError("NOT_FOUND", "الباقة غير متاحة")
    // A saved audience plan travels with the order; it is launched only after the payment is confirmed.
    if (req.audiencePlanId) {
      const plan = await prisma.audiencePlan.findFirst({ where: { id: req.audiencePlanId, userId }, select: { status: true } })
      if (!plan) throw new AppError("NOT_FOUND", "الخطة مش موجودة")
      if (plan.status !== "READY" && plan.status !== "PAYMENT_PENDING") throw new AppError("CONFLICT", "الخطة دي اتدفعت بالفعل أو لسه بتتجهز")
    }
    // Plans live in code: no CreditPackage row, the snapshot is the record of what was bought.
    data = {
      kind: "CREDITS", packageId: null, amountMinor: pkg.priceMinor, currency: pkg.currency, creditsQuantity: pkg.credits,
      aiInsightsQuantity: pkg.aiInsights ?? 0, deepResearchQuantity: pkg.deepResearch ?? 0,
      itemSnapshot: {
        packageKey: pkg.key, name: pkg.name, priceMinor: pkg.priceMinor, credits: pkg.credits, aiInsights: pkg.aiInsights ?? 0, deepResearch: pkg.deepResearch ?? 0, exportAllowed: pkg.exportAllowed !== false,
        ...planPerksSnapshot(pkg.plan),
        ...(req.audiencePlanId ? { audiencePlanId: req.audiencePlanId } : {}),
        ...(returnTo ? { returnTo: { path: returnTo.path, label: returnTo.label } } : {}),
      },
    }
  } else {
    const course = await prisma.course.findUnique({ where: { slug: req.courseSlug } })
    if (!course || !course.published || !course.checkoutEnabled) throw new AppError("NOT_FOUND", "الكورس غير متاح للشراء حاليًا")
    const enrolled = await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId, courseId: course.id } } })
    if (enrolled?.status === "ACTIVE") throw new AppError("CONFLICT", "إنت مشترك في الكورس بالفعل")
    data = {
      kind: "COURSE", courseId: course.id, amountMinor: course.priceMinor, currency: course.currency, includedCourseCredits: course.includedCredits,
      itemSnapshot: { courseSlug: course.slug, title: course.title, priceMinor: course.priceMinor, includedCredits: course.includedCredits },
    }
  }

  // Reuse an open order for the same item (same plan key and quantities) instead of creating duplicates.
  // Each plan gets its own order: buying the same package for another plan never re-points an order.
  const sameItem = (snap: unknown) => {
    const a = (snap ?? {}) as { packageKey?: string; credits?: number; audiencePlanId?: string }
    const b = data.itemSnapshot as { packageKey?: string; credits?: number; audiencePlanId?: string }
    return a.packageKey === b.packageKey && a.credits === b.credits && (a.audiencePlanId ?? null) === (b.audiencePlanId ?? null)
  }
  const candidates = await prisma.paymentOrder.findMany({
    where: {
      userId, status: "AWAITING_TRANSFER", expiresAt: { gt: new Date() }, kind: data.kind,
      ...(data.kind === "COURSE" ? { courseId: data.courseId } : {}),
      amountMinor: data.amountMinor, destinationNumberSnapshot: vc.destinationNumber,
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  })
  const open = data.kind === "COURSE" ? candidates[0] : candidates.find((o) => sameItem(o.itemSnapshot))
  if (open) {
    // Same package bought from another campaign: point the open order at the latest one.
    const snap = (open.itemSnapshot ?? {}) as Record<string, unknown>
    const current = snap.returnTo as { path?: string } | undefined
    if (returnTo && current?.path !== returnTo.path) {
      return prisma.paymentOrder.update({ where: { id: open.id }, data: { itemSnapshot: { ...snap, returnTo: { path: returnTo.path, label: returnTo.label } } } })
    }
    return open
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const reference = newReference()
    try {
      const order = await prisma.paymentOrder.create({
        data: {
          ...data,
          userId,
          reference,
          idempotencyKey,
          provider: viaGateway ? "PAYMOB" : "VODAFONE_CASH_MANUAL",
          fulfillmentIdempotencyKey: `fulfill:${reference}`,
          destinationNumberSnapshot: vc.destinationNumber,
          recipientNameSnapshot: vc.recipientName,
          instructionsSnapshot: vc.instructionsAr,
          expiresAt: new Date(Date.now() + vc.orderExpiryHours * 3600_000),
          ...(ctx.attribution ? { attribution: ctx.attribution as Prisma.InputJsonValue } : {}),
        },
      })
      await writeAudit({ actorId: userId, entity: "PaymentOrder", entityId: order.id, action: "ORDER_CREATED", meta: { kind: order.kind, amountMinor: order.amountMinor, reference } })
      if (req.kind === "CREDITS" && req.audiencePlanId) {
        await prisma.audiencePlan.updateMany({ where: { id: req.audiencePlanId, userId, status: { in: ["READY", "PAYMENT_PENDING"] } }, data: { status: "PAYMENT_PENDING", orderId: order.id, packageKey: req.packageKey } })
      }
      const snap = (ctx.attribution ?? {}) as { utm?: never; variants?: never }
      await trackServer("payment_started", {
        userId, anonymousId: ctx.anonymousId, dedupeKey: `payment_started:${order.id}`,
        props: { orderId: order.id, amountMinor: order.amountMinor, currency: order.currency, packageKey: (order.itemSnapshot as { packageKey?: string } | null)?.packageKey ?? "course" },
        utm: snap.utm ?? null, variants: snap.variants ?? null,
      })
      return order
    } catch (e) {
      if (!isUniqueViolation(e)) throw e
      const again = await prisma.paymentOrder.findUnique({ where: { idempotencyKey } })
      if (again) return again
    }
  }
  throw new AppError("INTERNAL", "تعذر إنشاء الطلب")
}

export async function getOwnedOrder(userId: string, orderId: string) {
  if (!/^[a-f0-9]{24}$/.test(orderId)) throw new AppError("NOT_FOUND", "الطلب غير موجود")
  const order = await prisma.paymentOrder.findUnique({ where: { id: orderId } })
  if (!order || order.userId !== userId) throw new AppError("NOT_FOUND", "الطلب غير موجود")
  return order
}

/** Customer-safe view: no storage keys, no admin notes. */
export async function presentOrderForUser(order: PaymentOrder) {
  const subs = await prisma.manualPaymentSubmission.findMany({
    where: { orderId: order.id },
    orderBy: { version: "desc" },
    select: { id: true, version: true, status: true, submittedAt: true, customerReference: true, rejectionReason: true },
  })
  const showFullNumber = ["AWAITING_TRANSFER", "NEEDS_INFO", "REJECTED", "PENDING_REVIEW"].includes(order.status)
  // Plan orders: the campaign launched on approval — the order page links to it, not to the builder.
  const planId = (order.itemSnapshot as { audiencePlanId?: unknown } | null)?.audiencePlanId
  const planRow = typeof planId === "string" && /^[a-f0-9]{24}$/.test(planId)
    ? await prisma.audiencePlan.findFirst({ where: { id: planId, userId: order.userId }, select: { id: true, status: true, inputs: true, presentation: true, packageKey: true, searchJobId: true } })
    : null
  const plan = order.status === "APPROVED" ? planRow : null
  const destinationNumber = showFullNumber ? order.destinationNumberSnapshot : maskWalletNumber(order.destinationNumberSnapshot)
  const orderPackageKey = (order.itemSnapshot as { packageKey?: unknown } | null)?.packageKey
  const isGateway = order.provider === "PAYMOB"
  return {
    campaign: plan ? { planId: plan.id, jobId: plan.searchJobId } : null,
    /** Phase 1: «مطاعم · الجيزة» for plan orders (null for top-ups and courses). */
    plan: planRow ? planSummary({ ...planRow, packageKey: planRow.packageKey ?? (typeof orderPackageKey === "string" ? orderPackageKey : null) }) : null,
    /** Phase 1: the package to pre-select = the package this order/plan was created for — never a default to the priciest. */
    recommendedPackageKey: planRow?.packageKey ?? (typeof orderPackageKey === "string" ? orderPackageKey : null),
    /** Phase 1: receiver name, wallet, support hours, review window (null = no promise) and the business WhatsApp link. */
    support: await buyerSupportInfo(isGateway ? "gateway" : { reference: order.reference, amountMinor: order.amountMinor, recipientName: order.recipientNameSnapshot, wallet: destinationNumber }),
    /** Phase 1: when the latest proof entered review (null when not under review). */
    waitingSince: order.status === "PENDING_REVIEW" ? (order.waitingSince ?? order.updatedAt) : null,
    id: order.id,
    reference: order.reference,
    kind: order.kind,
    /** "PAYMOB" = card/wallet (confirmed by the gateway), else manual Vodafone Cash. */
    gateway: order.provider === "PAYMOB" ? "PAYMOB" : "VODAFONE_CASH",
    item: order.itemSnapshot,
    amountMinor: order.amountMinor,
    currency: order.currency,
    creditsQuantity: order.creditsQuantity,
    aiInsightsQuantity: order.aiInsightsQuantity ?? 0,
    deepResearchQuantity: order.deepResearchQuantity ?? 0,
    includedCourseCredits: order.includedCourseCredits,
    status: order.status,
    statusLabel: ORDER_STATUS_LABELS_AR[order.status],
    destinationNumber,
    recipientName: order.recipientNameSnapshot,
    instructions: order.instructionsSnapshot,
    expiresAt: order.expiresAt,
    rejectionReason: order.rejectionReason,
    infoRequest: order.infoRequest,
    canSubmitProof: canSubmitProof(order),
    createdAt: order.createdAt,
    approvedAt: order.approvedAt,
    submissions: subs,
  }
}

export function canSubmitProof(order: Pick<PaymentOrder, "status" | "expiresAt">, now = new Date()) {
  if (order.status === "AWAITING_TRANSFER") return order.expiresAt > now
  return order.status === "NEEDS_INFO" || order.status === "REJECTED"
}

/**
 * Upload proof → PENDING_REVIEW. This NEVER grants anything; it only queues
 * the order for independent admin verification. Heuristic flags (reused
 * screenshot/reference) are informational and never auto-approve/reject.
 */
export async function submitPaymentProof(
  userId: string,
  orderId: string,
  file: Buffer,
  fields: unknown,
  ip?: string | null,
) {
  const order = await getOwnedOrder(userId, orderId)
  const vc = await getConfig("payments.vodafoneCash")
  await enforceRateLimit(`proof:${userId}`, 10, 3600)
  if (!canSubmitProof(order)) {
    throw new AppError(order.status === "AWAITING_TRANSFER" ? "ORDER_EXPIRED" : "INVALID_TRANSITION", order.status === "AWAITING_TRANSFER" ? "الطلب انتهت صلاحيته. اعمل طلب جديد." : "مينفعش ترفع إثبات للطلب ده دلوقتي")
  }
  if (order.submissionCount >= vc.maxSubmissionsPerOrder) throw new AppError("RATE_LIMITED", "وصلت للحد الأقصى لمحاولات الرفع. تواصل مع الدعم.")
  const f = proofFieldsSchema.parse(fields ?? {})
  const img = validatePaymentScreenshot(file, { maxBytes: vc.maxScreenshotBytes, maxDimension: vc.maxScreenshotDimension, allowedMimeTypes: vc.allowedMimeTypes })
  const senderNumber = f.senderNumber ? normalizeEgyptPhone(f.senderNumber)?.e164 ?? null : null
  if (f.senderNumber && !senderNumber) throw new AppError("VALIDATION_FAILED", "رقم المحوِّل غير صحيح")
  const customerReference = f.customerReference ? f.customerReference.replace(/\s+/g, "") : null

  const flags = new Set<string>()
  const [sameHash, sameRef, verifiedRef] = await Promise.all([
    prisma.manualPaymentSubmission.findFirst({ where: { screenshotSha256: img.sha256, orderId: { not: order.id } }, select: { id: true } }),
    customerReference ? prisma.manualPaymentSubmission.findFirst({ where: { customerReference, orderId: { not: order.id } }, select: { id: true } }) : null,
    customerReference ? prisma.verifiedTransferReference.findUnique({ where: { reference: customerReference } }) : null,
  ])
  if (sameHash) flags.add("DUPLICATE_SCREENSHOT")
  if (sameRef) flags.add("DUPLICATE_CUSTOMER_REFERENCE")
  if (verifiedRef) flags.add("REFERENCE_ALREADY_VERIFIED")
  if (order.submissionCount > 0) flags.add("RESUBMISSION")

  const storageKey = randomKey("payment-proofs", img.ext)
  await putObject(storageKey, file, img.mime)

  const submission = await withTransaction(async (tx) => {
    const moved = await tx.paymentOrder.updateMany({
      where: { id: order.id, status: { in: ["AWAITING_TRANSFER", "NEEDS_INFO", "REJECTED"] }, submissionCount: order.submissionCount },
      data: { status: "PENDING_REVIEW", waitingSince: new Date(), submissionCount: { increment: 1 }, flags: { set: [...new Set([...order.flags, ...flags])] }, rejectionReason: null, infoRequest: null },
    })
    if (moved.count !== 1) throw new AppError("CONFLICT", "الطلب اتغيّر. حدّث الصفحة وجرّب تاني.")
    await tx.manualPaymentSubmission.updateMany({ where: { orderId: order.id, status: { in: ["PENDING_REVIEW", "NEEDS_INFO"] } }, data: { status: "SUPERSEDED" } })
    const sub = await tx.manualPaymentSubmission.create({
      data: {
        orderId: order.id, userId, version: order.submissionCount + 1, expectedAmountMinor: order.amountMinor,
        destinationNumberSnapshot: order.destinationNumberSnapshot, senderNumber, customerReference,
        screenshotStorageKey: storageKey, screenshotSha256: img.sha256, screenshotMime: img.mime, screenshotBytes: img.bytes,
        screenshotWidth: img.width, screenshotHeight: img.height, flags: [...flags],
      },
    })
    await writeAudit(
      { actorId: userId, entity: "PaymentOrder", entityId: order.id, action: "PROOF_SUBMITTED", meta: { version: sub.version, flags: [...flags] }, ip },
      tx,
    )
    return sub
  })
  // Funnel: proof received — NOT a purchase (that is payment_approved, on admin approval only).
  await trackServer("payment_proof_submitted", { userId, dedupeKey: `payment_proof_submitted:${submission.id}`, props: { orderId: order.id, submission: submission.version } })
  // Phase 1: the people who approve payments hear about it now (fail-soft: never breaks the upload).
  const buyer = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } }).catch(() => null)
  await notifyAdminsOfProof({ orderId: order.id, reference: order.reference, amountMinor: order.amountMinor, buyerName: buyer?.name ?? null, version: submission.version, flags: [...new Set([...order.flags, ...flags])] })
    .catch((e) => logger.warn({ err: e instanceof Error ? e.message : e, orderId: order.id }, "admin proof alert failed"))
  return { submissionId: submission.id, version: submission.version, flags: [...flags] }
}

export async function cancelOrder(userId: string, orderId: string) {
  const order = await getOwnedOrder(userId, orderId)
  const res = await prisma.paymentOrder.updateMany({ where: { id: order.id, status: "AWAITING_TRANSFER" }, data: { status: "CANCELLED" } })
  if (res.count !== 1) throw new AppError("INVALID_TRANSITION", "مينفعش تلغي الطلب ده")
  await writeAudit({ actorId: userId, entity: "PaymentOrder", entityId: order.id, action: "ORDER_CANCELLED" })
}

export async function expireStaleOrders(now = new Date()) {
  const res = await prisma.paymentOrder.updateMany({ where: { status: "AWAITING_TRANSFER", expiresAt: { lt: now } }, data: { status: "EXPIRED" } })
  return res.count
}
