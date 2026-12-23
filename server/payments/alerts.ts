import { prisma } from "../db"
import { env } from "../env"
import { logger } from "../logger"
import { getConfig } from "../config/adminConfig"
import { sendBrandedMail } from "../notify"
import { PAYMENT } from "@/content/copy/payment"
import { egpText } from "@/lib/whatsapp"

/**
 * Phase 1 — every payment proof alerts the people who approve payments.
 * In-app notification for every ADMIN, plus an email to ADMIN_EMAILS (env)
 * and the `support.alertEmails` setting. Fail-soft: an alert problem is
 * logged and never breaks the buyer's upload.
 */

export const PAYMENT_PROOF_ALERT = "ADMIN_PAYMENT_PROOF"

/** ADMIN_EMAILS (comma/space/semicolon separated) ∪ support.alertEmails, lower-cased, de-duplicated, valid only. */
export function parseAdminEmails(raw: string | null | undefined, extra: string[] = []): string[] {
  const all = [...(raw ?? "").split(/[\s,;]+/), ...extra].map((e) => e.trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
  return [...new Set(all)].slice(0, 20)
}

export async function adminAlertEmails(): Promise<string[]> {
  const support = await getConfig("support")
  return parseAdminEmails(env().ADMIN_EMAILS ?? process.env.ADMIN_EMAILS, support.alertEmails)
}

export interface ProofAlertInput {
  orderId: string
  reference: string
  amountMinor: number
  buyerName: string | null
  version: number
  flags: string[]
}

export async function notifyAdminsOfProof(i: ProofAlertInput): Promise<{ inApp: number; emailed: number }> {
  const out = { inApp: 0, emailed: 0 }
  const amount = egpText(i.amountMinor)
  const title = PAYMENT.adminAlert.title(i.reference, amount)
  const body = PAYMENT.adminAlert.body(i.buyerName?.trim() || "عميل", i.version) + (i.flags.length ? PAYMENT.adminAlert.flagged(i.flags.join("، ")) : "")
  const link = `/admin/payments/${i.orderId}`
  const f = PAYMENT.mail.facts
  const facts: [string, string][] = [[f.customer, i.buyerName?.trim() || "عميل"], [f.order, i.reference], [f.amount, amount]]
  try {
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] },
      select: { id: true },
      take: 50,
    })
    if (admins.length) {
      const res = await prisma.notification.createMany({ data: admins.map((a) => ({ userId: a.id, type: PAYMENT_PROOF_ALERT, title, body, link })) })
      out.inApp = res.count
    }
  } catch (e) {
    logger.warn({ err: e instanceof Error ? e.message : e, orderId: i.orderId }, "admin in-app alert failed")
  }
  try {
    for (const to of await adminAlertEmails()) {
      if (await sendBrandedMail({ to, title, body, link, ctaLabel: PAYMENT.adminAlert.cta, kind: PAYMENT_PROOF_ALERT, internal: true, status: i.flags.length ? PAYMENT.mail.flagged : PAYMENT.mail.review, tone: i.flags.length ? "warning" : "info", facts })) out.emailed++
    }
  } catch (e) {
    logger.warn({ err: e instanceof Error ? e.message : e, orderId: i.orderId }, "admin email alert failed")
  }
  if (!out.inApp && !out.emailed) logger.warn({ orderId: i.orderId }, "payment proof uploaded but no admin could be alerted")
  return out
}

// ------------------------------ Queue summary ------------------------------

/** Waiting-time level for the admin queue colours. Thresholds come from the review window when one is set. */
export type AgeLevel = "ok" | "warn" | "late"

export function ageLevel(minutes: number, reviewWindowMinutes: number | null): AgeLevel {
  const late = reviewWindowMinutes ?? 120
  const warn = Math.max(1, Math.floor(late / 2))
  return minutes >= late ? "late" : minutes >= warn ? "warn" : "ok"
}

export const minutesSince = (d: Date, now = new Date()) => Math.max(0, Math.floor((now.getTime() - d.getTime()) / 60_000))

export interface PaymentQueueSummary {
  /** Orders with a proof waiting for an admin decision. */
  pendingReview: number
  /** Orders waiting for the buyer to answer an info request. */
  needsInfo: number
  /** When the oldest PENDING_REVIEW proof arrived (ISO), null when the queue is empty. */
  oldestWaitingSince: string | null
  oldestWaitingMinutes: number | null
  oldestLevel: AgeLevel | null
  oldestOrderId: string | null
  /** The committed review window (setting), null when none is set. */
  reviewWindowMinutes: number | null
}

/** Pending payments count + oldest waiting age — for the admin shell badge and the overview. */
export async function paymentQueueSummary(now = new Date()): Promise<PaymentQueueSummary> {
  const [pendingReview, needsInfo, oldest, support] = await Promise.all([
    prisma.paymentOrder.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.paymentOrder.count({ where: { status: "NEEDS_INFO" } }),
    oldestPending(),
    getConfig("support"),
  ])
  const minutes = oldest ? minutesSince(oldest.since, now) : null
  return {
    pendingReview,
    needsInfo,
    oldestWaitingSince: oldest ? oldest.since.toISOString() : null,
    oldestWaitingMinutes: minutes,
    oldestLevel: minutes === null ? null : ageLevel(minutes, support.reviewWindowMinutes),
    oldestOrderId: oldest?.id ?? null,
    reviewWindowMinutes: support.reviewWindowMinutes,
  }
}

/** Oldest PENDING_REVIEW order (orders from before Phase 1 have no waitingSince: their updatedAt is used). */
async function oldestPending(): Promise<{ id: string; since: Date } | null> {
  const [withField, legacy] = await Promise.all([
    prisma.paymentOrder.findFirst({ where: { status: "PENDING_REVIEW", waitingSince: { not: null } }, orderBy: { waitingSince: "asc" }, select: { id: true, waitingSince: true } }),
    prisma.paymentOrder.findFirst({
      where: { status: "PENDING_REVIEW", OR: [{ waitingSince: null }, { waitingSince: { isSet: false } }] },
      orderBy: { updatedAt: "asc" },
      select: { id: true, updatedAt: true },
    }),
  ])
  const a = withField?.waitingSince ? { id: withField.id, since: withField.waitingSince } : null
  const b = legacy ? { id: legacy.id, since: legacy.updatedAt } : null
  if (!a) return b
  if (!b) return a
  return a.since <= b.since ? a : b
}
