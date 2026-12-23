import type { PaymentOrder } from "@prisma/client"
import { z } from "zod"
import { prisma, withTransaction, isUniqueViolation, type Tx } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"
import { grantCredits } from "../credits/wallet"
import { notifyUser, type MailExtras } from "../notify"
import { egpText } from "@/lib/whatsapp"
import { logger } from "../logger"
import { readReturnTo } from "../campaigns/resume"
import { PAYMENT } from "@/content/copy/payment"
import { recordEvent, userContext } from "../analytics/ingest"
import { sendMetaPurchase } from "../analytics/meta"
import { launchPaidPlan, type LaunchResult } from "../plans/launch"
import { grantLibraryForOrder } from "../datacenter/service"

/**
 * Manual Vodafone Cash review. A screenshot is evidence, NOT confirmation:
 * approval requires an ADMIN who independently checked the wallet's
 * transaction history and attests to it via the checklist. Fulfillment is
 * exactly-once: conditional status transition + unique ledger/entitlement
 * idempotency keys, all in one transaction.
 */

export const approveSchema = z.object({
  /** The amount the admin saw in the wallet. Omit it with `useExpectedAmount: true` (one-click «المبلغ مطابق»). */
  verifiedAmountMinor: z.number().int().positive().optional(),
  /** Phase 1: the admin attests the wallet shows exactly the order's amount — the order amount is used as the verified amount. */
  useExpectedAmount: z.literal(true).optional(),
  verifiedExternalReference: z.string().trim().max(64).optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
  checklist: z.object({
    checkedWalletHistory: z.literal(true),
    amountMatches: z.literal(true),
    destinationMatches: z.literal(true),
    senderOrReferenceChecked: z.literal(true),
    notPreviouslyUsed: z.literal(true),
  }),
}).refine((d) => d.verifiedAmountMinor !== undefined || d.useExpectedAmount === true, { message: "اكتب المبلغ اللي وصل أو علّم إن المبلغ مطابق", path: ["verifiedAmountMinor"] })

export const rejectSchema = z.object({ reason: z.string().trim().min(3).max(500), note: z.string().trim().max(1000).optional().nullable() })
export const requestInfoSchema = z.object({ message: z.string().trim().min(3).max(500) })

interface Actor {
  id: string
  role: string
}

function assertAdmin(actor: Actor) {
  if (actor.role !== "ADMIN") throw new AppError("FORBIDDEN", "مراجعة المدفوعات للأدمن فقط")
}

async function fulfill(tx: Tx, order: PaymentOrder, actor: { id: string | null; role: string }) {
  const base = order.fulfillmentIdempotencyKey
  if (order.kind === "CREDITS") {
    await grantCredits(
      { userId: order.userId, amount: order.creditsQuantity, type: "PURCHASE", idempotencyKey: `${base}:credits`, referenceType: "PaymentOrder", referenceId: order.id, createdById: actor.id ?? undefined },
      tx,
    )
    await tx.entitlementGrant.create({
      data: { userId: order.userId, kind: "PACKAGE_CREDITS", orderId: order.id, credits: order.creditsQuantity, idempotencyKey: `${base}:package`, grantedById: actor.id },
    })
    // Package allowances (quantities snapshotted on the order at checkout).
    const allowances = [
      { unit: "AI_INSIGHT" as const, amount: order.aiInsightsQuantity ?? 0, key: "ai", kind: "PACKAGE_AI_INSIGHTS" },
      { unit: "DEEP_RESEARCH" as const, amount: order.deepResearchQuantity ?? 0, key: "research", kind: "PACKAGE_DEEP_RESEARCH" },
    ]
    for (const a of allowances) {
      if (a.amount <= 0) continue
      await grantCredits(
        { userId: order.userId, unit: a.unit, amount: a.amount, type: "PURCHASE", idempotencyKey: `${base}:${a.key}`, referenceType: "PaymentOrder", referenceId: order.id, createdById: actor.id ?? undefined },
        tx,
      )
      await tx.entitlementGrant.create({
        data: { userId: order.userId, kind: a.kind, orderId: order.id, credits: a.amount, idempotencyKey: `${base}:${a.key}-grant`, grantedById: actor.id },
      })
    }
    // Growth/Scale: open (or upgrade) the customer's library access in the same transaction.
    await grantLibraryForOrder(tx, order, actor.id)
    return
  }
  if (!order.courseId) throw new AppError("INTERNAL", "course order without courseId")
  const enrollment = await tx.courseEnrollment.findUnique({ where: { userId_courseId: { userId: order.userId, courseId: order.courseId } } })
  if (!enrollment) {
    await tx.courseEnrollment.create({ data: { userId: order.userId, courseId: order.courseId, orderId: order.id, source: "PAID_ORDER" } })
  } else if (enrollment.status !== "ACTIVE") {
    await tx.courseEnrollment.update({ where: { id: enrollment.id }, data: { status: "ACTIVE", orderId: order.id, source: "PAID_ORDER" } })
  }
  await tx.entitlementGrant.create({
    data: { userId: order.userId, kind: "COURSE_ACCESS", courseId: order.courseId, orderId: order.id, idempotencyKey: `${base}:course-access`, grantedById: actor.id },
  })
  if (order.includedCourseCredits > 0) {
    await grantCredits(
      { userId: order.userId, amount: order.includedCourseCredits, type: "COURSE_GRANT", idempotencyKey: `${base}:course-credits`, referenceType: "PaymentOrder", referenceId: order.id, createdById: actor.id ?? undefined },
      tx,
    )
    await tx.entitlementGrant.create({
      data: { userId: order.userId, kind: "COURSE_CREDITS", courseId: order.courseId, orderId: order.id, credits: order.includedCourseCredits, idempotencyKey: `${base}:course-credits-grant`, grantedById: actor.id },
    })
  }
}

export async function approveOrder(actor: Actor, orderId: string, input: unknown) {
  assertAdmin(actor)
  const data = approveSchema.parse(input)
  const order = await prisma.paymentOrder.findUnique({ where: { id: orderId } })
  if (!order) throw new AppError("NOT_FOUND", "الطلب غير موجود")
  if (order.status === "APPROVED") throw new AppError("ALREADY_PROCESSED", "الطلب ده اتوافق عليه قبل كده")
  if (order.status !== "PENDING_REVIEW") throw new AppError("INVALID_TRANSITION", "الطلب مش في حالة مراجعة")
  const verifiedAmountMinor = data.verifiedAmountMinor ?? order.amountMinor
  if (verifiedAmountMinor !== order.amountMinor) {
    throw new AppError("AMOUNT_MISMATCH", "المبلغ المستلم مش مطابق للمطلوب. اطلب معلومات إضافية أو ارفض مع ذكر السبب.", {
      expected: order.amountMinor, received: verifiedAmountMinor,
    })
  }
  const reference = data.verifiedExternalReference?.replace(/\s+/g, "") || null
  try {
    return await settleOrder(orderId, actor, { from: ["PENDING_REVIEW"], verifiedAmountMinor, reference, manualReference: true, note: data.note ?? null, checklist: { ...data.checklist, oneClickAmount: data.verifiedAmountMinor === undefined } })
  } catch (e) {
    if (isUniqueViolation(e)) {
      const current = await prisma.paymentOrder.findUnique({ where: { id: orderId } })
      if (current?.status === "APPROVED") throw new AppError("ALREADY_PROCESSED", "الطلب ده اتوافق عليه قبل كده")
      if (reference && (await prisma.verifiedTransferReference.findUnique({ where: { reference } }))) {
        throw new AppError("DUPLICATE_REFERENCE", "رقم العملية ده اتسجّل على طلب تاني قبل كده — محتاج مراجعة يدوية")
      }
    }
    throw e
  }
}

/**
 * A card/wallet payment the gateway confirmed (signature-verified webhook, amount
 * checked by the caller). Same exactly-once settlement as a manual approval:
 * the conditional status move means a duplicate callback can never credit twice.
 */
export async function approveGatewayPayment(orderId: string, info: { amountMinor: number; transactionId: string; provider: string }) {
  try {
    return await settleOrder(orderId, { id: null, role: "SYSTEM" }, {
      from: ["AWAITING_TRANSFER", "PENDING_REVIEW", "NEEDS_INFO", "EXPIRED"],
      verifiedAmountMinor: info.amountMinor,
      reference: `${info.provider}:${info.transactionId}`,
      manualReference: false,
      note: null,
      checklist: { verifiedBy: info.provider },
    })
  } catch (e) {
    const current = await prisma.paymentOrder.findUnique({ where: { id: orderId } })
    if (current?.status === "APPROVED") return current
    throw e
  }
}

type ApprovedOrder = Pick<PaymentOrder, "id" | "kind" | "itemSnapshot" | "creditsQuantity" | "aiInsightsQuantity" | "deepResearchQuantity" | "includedCourseCredits">

/**
 * Pure: the customer's approval message. A saved plan launches by itself on
 * approval, so it links to the running campaign's results («حملتك بدأت»),
 * never to the builder; a failed launch links to the plan (launchPaidPlan
 * already sent the "needs a step" notice). Legacy builder orders resume the
 * campaign the customer was building; plain top-ups link to the order.
 */
export function approvalNotice(order: ApprovedOrder, launch: LaunchResult | null): { title: string; body: string; link: string } {
  const snap = (order.itemSnapshot ?? null) as { name?: string; audiencePlanId?: string } | null
  const resume = order.kind === "CREDITS" ? readReturnTo(order.itemSnapshot) : null
  const pkgName = snap?.name ?? "الباقة"
  if (order.kind === "COURSE") {
    return {
      title: PAYMENT.approvedTitle(pkgName),
      body: `اتفعّل اشتراكك في الكورس${order.includedCourseCredits ? ` واتضاف ${order.includedCourseCredits} لرصيدك` : ""}.`,
      link: `/dashboard/billing/${order.id}`,
    }
  }
  if (launch?.status === "LAUNCHED") {
    return { title: PAYMENT.launchedTitle, body: PAYMENT.launchedBody(resume?.label ?? null), link: `/dashboard/results/${launch.jobId}` }
  }
  const planId = typeof snap?.audiencePlanId === "string" ? snap.audiencePlanId : null
  if (planId && launch?.status === "FAILED") {
    return { title: PAYMENT.approvedTitle(pkgName), body: PAYMENT.planNeedsStepBody, link: `/dashboard/plans/${planId}` }
  }
  return {
    title: resume ? PAYMENT.approvedNotification(resume.label) : PAYMENT.approvedTitle(pkgName),
    body: PAYMENT.approvedBody(order.creditsQuantity, order.aiInsightsQuantity ?? 0, order.deepResearchQuantity ?? 0, !!resume),
    link: resume ? resume.path : `/dashboard/billing/${order.id}`,
  }
}

/** The order as a small receipt, for emails. */
function orderFacts(o: { reference: string; amountMinor: number; itemSnapshot: unknown }): [string, string | null][] {
  const f = PAYMENT.mail.facts
  return [[f.order, o.reference], [f.item, (o.itemSnapshot as { name?: string } | null)?.name ?? null], [f.amount, egpText(o.amountMinor)]]
}

function approvalMail(order: PaymentOrder, launch: LaunchResult | null): MailExtras {
  const { link } = approvalNotice(order, launch)
  const ctaLabel = launch?.status === "LAUNCHED" ? PAYMENT.launchedCta : link.startsWith("/dashboard/plans/") ? PAYMENT.planCta : link.startsWith("/dashboard/billing/") ? PAYMENT.mail.openOrder : PAYMENT.resumeCta
  const credits = order.kind === "CREDITS" ? order.creditsQuantity : order.includedCourseCredits
  return { status: PAYMENT.mail.approved, tone: "success", ctaLabel, facts: [...orderFacts(order), [PAYMENT.mail.facts.credits, credits ? `${credits} عميل` : null]] }
}

async function settleOrder(
  orderId: string,
  actor: { id: string | null; role: string },
  opts: { from: PaymentOrder["status"][]; verifiedAmountMinor: number; reference: string | null; manualReference: boolean; note: string | null; checklist: unknown },
) {
  const { reference } = opts
  const approved = await withTransaction(async (tx) => {
    const now = new Date()
    const moved = await tx.paymentOrder.updateMany({
      where: { id: orderId, status: { in: opts.from } },
      data: {
        status: "APPROVED", reviewedById: actor.id, reviewedAt: now, approvedAt: now, fulfilledAt: now,
        verifiedAmountMinor: opts.verifiedAmountMinor, verifiedExternalReference: reference,
      },
    })
    if (moved.count !== 1) throw new AppError("ALREADY_PROCESSED", "الطلب اتراجع بالفعل من أدمن تاني")
    // Manual transfers: a wallet reference can back only one order (gateway ids are deduped by PaymentEvent).
    if (reference && opts.manualReference && actor.id) await tx.verifiedTransferReference.create({ data: { reference, orderId, createdById: actor.id ?? undefined } })
    const latest = await tx.manualPaymentSubmission.findFirst({ where: { orderId, status: "PENDING_REVIEW" }, orderBy: { version: "desc" } })
    if (latest) {
      await tx.manualPaymentSubmission.update({ where: { id: latest.id }, data: { status: "APPROVED", reviewedById: actor.id, reviewedAt: now, adminNotes: opts.note } })
    }
    const fresh = await tx.paymentOrder.findUniqueOrThrow({ where: { id: orderId } })
    await fulfill(tx, fresh, actor)
    // Funnel (Phase 6): the purchase conversion exists only here, inside the approval transaction.
    const snap = (fresh.attribution ?? null) as { utm?: never; variants?: never } | null
    const ctx = snap?.utm || snap?.variants ? { utm: snap.utm ?? null, variants: snap.variants ?? null } : await userContext(fresh.userId, tx)
    const packageKey = (fresh.itemSnapshot as { packageKey?: string } | null)?.packageKey ?? "course"
    const money = { orderId, amountMinor: fresh.amountMinor, currency: fresh.currency, packageKey }
    // Phase 4 metric: minutes from the latest proof to approval (manual reviews only).
    const waited = opts.manualReference && fresh.waitingSince ? Math.max(0, Math.round((now.getTime() - fresh.waitingSince.getTime()) / 60_000)) : null
    await recordEvent({ name: "payment_approved", source: "server", dedupeKey: `payment_approved:${orderId}`, userId: fresh.userId, props: { ...money, ...(waited !== null ? { minutesFromProof: waited } : {}) }, ...ctx }, tx)
    if (fresh.kind === "CREDITS") {
      const previous = await tx.paymentOrder.count({ where: { userId: fresh.userId, kind: "CREDITS", status: "APPROVED", id: { not: orderId } } })
      if (previous > 0) {
        await recordEvent({ name: "repeat_purchase_completed", source: "server", dedupeKey: `repeat_purchase_completed:${orderId}`, userId: fresh.userId, props: { ...money, previous }, ...ctx }, tx)
      }
    }
    await writeAudit(
      {
        actorId: actor.id, actorRole: actor.role, entity: "PaymentOrder", entityId: orderId, action: "PAYMENT_APPROVED",
        meta: { kind: fresh.kind, amountMinor: fresh.amountMinor, credits: fresh.creditsQuantity, courseCredits: fresh.includedCourseCredits, reference, checklist: opts.checklist, note: opts.note },
      },
      tx,
    )
    return fresh
  })
  // A saved audience plan bought with this order starts now — exactly once, never blocking the approval.
  // Launch BEFORE notifying, so the message can point at the running campaign instead of «ابدأ حملة».
  const launch = approved.kind === "CREDITS"
    ? await launchPaidPlan(approved.id).catch((e) => {
        logger.warn({ err: e instanceof Error ? e.message : e, orderId: approved.id }, "plan launch after approval failed")
        return null
      })
    : null
  // Notification only (outside the transaction).
  await notifyUser({ userId: approved.userId, type: "PAYMENT_APPROVED", ...approvalNotice(approved, launch), email: true, mail: approvalMail(approved, launch) })
    .catch((e) => logger.warn({ err: e }, "notify failed"))
  // Meta Purchase (CAPI) — only after approval, only with marketing consent; never throws.
  const buyer = await prisma.user.findUnique({ where: { id: approved.userId }, select: { email: true } })
  await sendMetaPurchase(approved, buyer?.email ?? null)
  return approved
}

export async function rejectOrder(actor: Actor, orderId: string, input: unknown) {
  assertAdmin(actor)
  const data = rejectSchema.parse(input)
  const now = new Date()
  const res = await withTransaction(async (tx) => {
    const moved = await tx.paymentOrder.updateMany({
      where: { id: orderId, status: { in: ["PENDING_REVIEW", "NEEDS_INFO"] } },
      data: { status: "REJECTED", rejectionReason: data.reason, reviewedById: actor.id, reviewedAt: now },
    })
    if (moved.count !== 1) throw new AppError("INVALID_TRANSITION", "مينفعش ترفض الطلب ده في حالته الحالية")
    await tx.manualPaymentSubmission.updateMany({
      where: { orderId, status: "PENDING_REVIEW" },
      data: { status: "REJECTED", rejectionReason: data.reason, reviewedById: actor.id, reviewedAt: now, adminNotes: data.note },
    })
    await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "PaymentOrder", entityId: orderId, action: "PAYMENT_REJECTED", meta: { reason: data.reason } }, tx)
    return tx.paymentOrder.findUniqueOrThrow({ where: { id: orderId } })
  })
  await notifyUser({ userId: res.userId, type: "PAYMENT_REJECTED", title: "ماقدرناش نأكد تحويلك", body: `السبب: ${data.reason}. تقدر ترفع إثبات جديد أو تتواصل مع الدعم.`, link: `/dashboard/billing/${res.id}`, email: true, mail: { status: PAYMENT.mail.rejected, tone: "warning", ctaLabel: PAYMENT.mail.openOrder, facts: orderFacts(res) } }).catch(() => {})
  return res
}

export async function requestMoreInfo(actor: Actor, orderId: string, input: unknown) {
  assertAdmin(actor)
  const data = requestInfoSchema.parse(input)
  const now = new Date()
  const res = await withTransaction(async (tx) => {
    const moved = await tx.paymentOrder.updateMany({
      where: { id: orderId, status: "PENDING_REVIEW" },
      data: { status: "NEEDS_INFO", infoRequest: data.message, reviewedById: actor.id, reviewedAt: now },
    })
    if (moved.count !== 1) throw new AppError("INVALID_TRANSITION", "الطلب مش تحت المراجعة")
    await tx.manualPaymentSubmission.updateMany({ where: { orderId, status: "PENDING_REVIEW" }, data: { status: "NEEDS_INFO", reviewedById: actor.id, reviewedAt: now, adminNotes: data.message } })
    await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "PaymentOrder", entityId: orderId, action: "PAYMENT_NEEDS_INFO", meta: { message: data.message } }, tx)
    return tx.paymentOrder.findUniqueOrThrow({ where: { id: orderId } })
  })
  await notifyUser({ userId: res.userId, type: "PAYMENT_NEEDS_INFO", title: "محتاجين معلومة إضافية عن التحويل", body: data.message, link: `/dashboard/billing/${res.id}`, email: true, mail: { status: PAYMENT.mail.needsInfo, tone: "warning", ctaLabel: PAYMENT.mail.reply, facts: orderFacts(res) } }).catch(() => {})
  return res
}

/** Admin review detail: order, user, submissions and investigation hints. */
export async function getOrderForReview(orderId: string) {
  if (!/^[a-f0-9]{24}$/.test(orderId)) throw new AppError("NOT_FOUND", "الطلب غير موجود")
  const order = await prisma.paymentOrder.findUnique({ where: { id: orderId }, include: { submissions: { orderBy: { version: "desc" } } } })
  if (!order) throw new AppError("NOT_FOUND", "الطلب غير موجود")
  const user = await prisma.user.findUnique({ where: { id: order.userId }, select: { id: true, name: true, email: true, createdAt: true } })
  const hashes = order.submissions.map((s) => s.screenshotSha256)
  const refs = order.submissions.map((s) => s.customerReference).filter((x): x is string => !!x)
  const [sameHash, sameRef] = await Promise.all([
    prisma.manualPaymentSubmission.findMany({ where: { screenshotSha256: { in: hashes }, orderId: { not: orderId } }, select: { orderId: true }, take: 20 }),
    refs.length ? prisma.manualPaymentSubmission.findMany({ where: { customerReference: { in: refs }, orderId: { not: orderId } }, select: { orderId: true }, take: 20 }) : [],
  ])
  const relatedOrderIds = [...new Set([...sameHash, ...sameRef].map((x) => x.orderId))]
  return {
    order: { ...order, submissions: order.submissions.map(({ screenshotStorageKey: _key, ...s }) => s) },
    user,
    investigation: { relatedOrderIds, duplicateScreenshot: sameHash.length > 0, duplicateReference: sameRef.length > 0 },
  }
}
