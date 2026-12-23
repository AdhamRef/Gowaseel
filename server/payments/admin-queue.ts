import type { PaymentOrder } from "@prisma/client"
import { prisma } from "../db"
import { getConfig } from "../config/adminConfig"
import { mailConfigured, sendBrandedMail } from "../notify"
import { planSummary, type PlanSummary } from "../plans/summary"
import { PAYMENT } from "@/content/copy/payment"
import { adminCampaignReadyMessage, adminProofReceivedMessage, adminUnpaidFollowUpMessage, egpText, waMeLink } from "@/lib/whatsapp"
import { ageLevel, minutesSince, type AgeLevel } from "./alerts"

/**
 * Phase 1 — admin payment queue helpers: waiting time, proof thumbnail,
 * expected amount, "approve and next", and unpaid-order recovery (wa.me
 * follow-up links for a human to send + best-effort reminder emails).
 */

type QueueUser = { id: string; name: string | null; email: string; phone: string | null; whatsappOptIn: boolean }
const USER_SELECT = { id: true, name: true, email: true, phone: true, whatsappOptIn: true } as const

/** Authenticated, audited, no-store admin screenshot URL (existing route). */
export const proofImageUrl = (orderId: string, submissionId: string) => `/api/admin/payments/${orderId}/screenshot/${submissionId}`

/** The buyer's WhatsApp only when they opted in at signup (or later in their account). */
const buyerWhatsapp = (u: QueueUser | null | undefined) => (u?.whatsappOptIn && u.phone ? u.phone : null)

export interface AdminQueueExtras {
  /** When the latest proof entered review (PENDING_REVIEW only; legacy orders fall back to updatedAt). */
  waitingSince: string | null
  waitingMinutes: number | null
  waitingLevel: AgeLevel | null
  expectedAmountMinor: number
  /** Latest submission's screenshot (null when none or deleted by retention). Use as <img src> — admin session cookie required. */
  proof: { submissionId: string; version: number; thumbnailUrl: string; submittedAt: string; senderNumber: string | null; customerReference: string | null } | null
  /** Buyer WhatsApp (opted-in only) and a prefilled follow-up link for the order's current state. */
  buyerWhatsapp: string | null
  followUpLink: string | null
  plan: PlanSummary | null
}

export async function queueExtras(orders: PaymentOrder[], users: Map<string, QueueUser>, now = new Date()): Promise<Map<string, AdminQueueExtras>> {
  const ids = orders.map((o) => o.id)
  const [subs, support, plans] = await Promise.all([
    ids.length
      ? prisma.manualPaymentSubmission.findMany({
          where: { orderId: { in: ids }, OR: [{ screenshotDeletedAt: null }, { screenshotDeletedAt: { isSet: false } }] },
          orderBy: { version: "desc" },
          select: { id: true, orderId: true, version: true, submittedAt: true, senderNumber: true, customerReference: true },
        })
      : [],
    getConfig("support"),
    loadPlans(orders),
  ])
  const latest = new Map<string, (typeof subs)[number]>()
  for (const s of subs) if (!latest.has(s.orderId)) latest.set(s.orderId, s)
  const out = new Map<string, AdminQueueExtras>()
  for (const o of orders) {
    const since = o.status === "PENDING_REVIEW" ? (o.waitingSince ?? o.updatedAt) : null
    const minutes = since ? minutesSince(since, now) : null
    const s = latest.get(o.id)
    const u = users.get(o.userId)
    const wa = buyerWhatsapp(u)
    const msg = o.status === "AWAITING_TRANSFER"
      ? adminUnpaidFollowUpMessage({ reference: o.reference, amountMinor: o.amountMinor, name: u?.name })
      : o.status === "APPROVED"
        ? adminCampaignReadyMessage({ reference: o.reference, name: u?.name })
        : adminProofReceivedMessage({ reference: o.reference, name: u?.name })
    out.set(o.id, {
      waitingSince: since ? since.toISOString() : null,
      waitingMinutes: minutes,
      waitingLevel: minutes === null ? null : ageLevel(minutes, support.reviewWindowMinutes),
      expectedAmountMinor: o.amountMinor,
      proof: s ? { submissionId: s.id, version: s.version, thumbnailUrl: proofImageUrl(o.id, s.id), submittedAt: s.submittedAt.toISOString(), senderNumber: s.senderNumber, customerReference: s.customerReference } : null,
      buyerWhatsapp: wa,
      followUpLink: wa ? waMeLink(wa, msg) : null,
      plan: plans.get(o.id) ?? null,
    })
  }
  return out
}

async function loadPlans(orders: PaymentOrder[]): Promise<Map<string, PlanSummary>> {
  const byOrder = new Map<string, string>()
  for (const o of orders) {
    const id = (o.itemSnapshot as { audiencePlanId?: unknown } | null)?.audiencePlanId
    if (typeof id === "string" && /^[a-f0-9]{24}$/.test(id)) byOrder.set(o.id, id)
  }
  if (!byOrder.size) return new Map()
  const rows = await prisma.audiencePlan.findMany({ where: { id: { in: [...new Set(byOrder.values())] } }, select: { id: true, status: true, inputs: true, presentation: true, packageKey: true } })
  const byId = new Map(rows.map((r) => [r.id, planSummary(r)]))
  return new Map([...byOrder].flatMap(([orderId, planId]) => (byId.has(planId) ? [[orderId, byId.get(planId)!] as const] : [])))
}

export async function usersById(ids: string[]): Promise<Map<string, QueueUser>> {
  const rows = ids.length ? await prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: USER_SELECT }) : []
  return new Map(rows.map((u) => [u.id, u]))
}

/**
 * "Approve and next": the oldest order still waiting for a decision, other
 * than the one just handled. Oldest proof first (FIFO = fairest wait).
 */
export async function nextPendingOrderId(excludeId?: string | null): Promise<string | null> {
  const not = excludeId && /^[a-f0-9]{24}$/.test(excludeId) ? { id: { not: excludeId } } : {}
  const [withField, legacy] = await Promise.all([
    prisma.paymentOrder.findFirst({ where: { status: "PENDING_REVIEW", waitingSince: { not: null }, ...not }, orderBy: { waitingSince: "asc" }, select: { id: true, waitingSince: true } }),
    prisma.paymentOrder.findFirst({ where: { status: "PENDING_REVIEW", OR: [{ waitingSince: null }, { waitingSince: { isSet: false } }], ...not }, orderBy: { updatedAt: "asc" }, select: { id: true, updatedAt: true } }),
  ])
  if (withField && legacy) return withField.waitingSince! <= legacy.updatedAt ? withField.id : legacy.id
  return withField?.id ?? legacy?.id ?? null
}

// ------------------------------ Unpaid-order recovery ------------------------------

export const REMINDER_STAGES = [
  { key: "2h", afterMinutes: 120 },
  { key: "24h", afterMinutes: 24 * 60 },
] as const
export type ReminderStage = (typeof REMINDER_STAGES)[number]["key"]

/** The latest stage an order of this age has reached (null under 2 h). */
export function reminderStageFor(ageMinutes: number): ReminderStage | null {
  let stage: ReminderStage | null = null
  for (const s of REMINDER_STAGES) if (ageMinutes >= s.afterMinutes) stage = s.key
  return stage
}

export interface RecoveryItem {
  id: string
  reference: string
  amountMinor: number
  createdAt: string
  expiresAt: string
  ageMinutes: number
  stage: ReminderStage
  remindersSent: string[]
  user: { id: string; name: string | null; email: string } | null
  buyerWhatsapp: string | null
  /** wa.me link with a prefilled Arabic follow-up (a human sends it; null when the buyer didn't opt in). */
  followUpLink: string | null
  plan: PlanSummary | null
}

/** Vodafone Cash orders still waiting for the transfer for 2 h+ (not expired), oldest first. */
export async function listUnpaidOrders(now = new Date(), limit = 100): Promise<{ items: RecoveryItem[]; counts: Record<ReminderStage, number>; mailConfigured: boolean }> {
  const orders = await prisma.paymentOrder.findMany({
    where: { status: "AWAITING_TRANSFER", provider: "VODAFONE_CASH_MANUAL", createdAt: { lte: new Date(now.getTime() - REMINDER_STAGES[0].afterMinutes * 60_000) }, expiresAt: { gt: now } },
    orderBy: { createdAt: "asc" },
    take: Math.min(500, Math.max(1, limit)),
  })
  const users = await usersById(orders.map((o) => o.userId))
  const extras = await queueExtras(orders, users, now)
  const items: RecoveryItem[] = orders.map((o) => {
    const age = minutesSince(o.createdAt, now)
    const u = users.get(o.userId)
    const x = extras.get(o.id)!
    return {
      id: o.id, reference: o.reference, amountMinor: o.amountMinor, createdAt: o.createdAt.toISOString(), expiresAt: o.expiresAt.toISOString(),
      ageMinutes: age, stage: reminderStageFor(age) ?? "2h", remindersSent: o.remindersSent ?? [],
      user: u ? { id: u.id, name: u.name, email: u.email } : null,
      buyerWhatsapp: x.buyerWhatsapp, followUpLink: x.followUpLink, plan: x.plan,
    }
  })
  return { items, counts: { "2h": items.filter((i) => i.stage === "2h").length, "24h": items.filter((i) => i.stage === "24h").length }, mailConfigured: mailConfigured() }
}

/**
 * Email the buyer once per stage (2 h, 24 h) while the order still waits for
 * the transfer. Runs from the worker's hourly sweep and from the admin
 * recovery screen. Only marks a stage when the email was actually handed to
 * SMTP; an order first seen after 24 h gets only the 24 h email.
 */
export async function sendUnpaidReminders(now = new Date()): Promise<{ considered: number; sent: number; skipped: number; mailConfigured: boolean }> {
  if (!mailConfigured()) return { considered: 0, sent: 0, skipped: 0, mailConfigured: false }
  const { items } = await listUnpaidOrders(now, 200)
  let sent = 0
  let skipped = 0
  for (const i of items) {
    if (i.remindersSent.includes(i.stage) || !i.user?.email) {
      skipped++
      continue
    }
    // Claim the stage first so two sweeps can't both email (later stages imply the earlier ones).
    const stages = REMINDER_STAGES.slice(0, REMINDER_STAGES.findIndex((s) => s.key === i.stage) + 1).map((s) => s.key)
    // Optimistic claim on updatedAt: a concurrent sweep that claimed first changed it.
    const row = await prisma.paymentOrder.findUnique({ where: { id: i.id }, select: { updatedAt: true, remindersSent: true, status: true } })
    const claimed = row && row.status === "AWAITING_TRANSFER" && !(row.remindersSent ?? []).includes(i.stage)
      ? await prisma.paymentOrder.updateMany({
          where: { id: i.id, status: "AWAITING_TRANSFER", updatedAt: row.updatedAt },
          data: { remindersSent: { set: [...new Set([...(row.remindersSent ?? []), ...stages])] } },
        })
      : { count: 0 }
    if (claimed.count !== 1) {
      skipped++
      continue
    }
    const amount = egpText(i.amountMinor)
    const plan = i.plan?.label || null
    const ok = await sendBrandedMail({
      to: i.user.email,
      title: PAYMENT.reminder.title(i.reference),
      body: i.stage === "24h" ? PAYMENT.reminder.body24h(amount, plan) : PAYMENT.reminder.body2h(amount, plan),
      link: `/dashboard/billing/${i.id}`,
      ctaLabel: PAYMENT.reminder.cta,
      status: PAYMENT.mail.waiting,
      facts: [[PAYMENT.mail.facts.order, i.reference], [PAYMENT.mail.facts.campaign, plan], [PAYMENT.mail.facts.amount, amount]],
      steps: PAYMENT.steps,
      kind: `PAYMENT_REMINDER_${i.stage}`,
    })
    if (!ok) {
      // Not sent (SMTP problem, already logged): release the stage so a later sweep retries.
      await prisma.paymentOrder.updateMany({ where: { id: i.id }, data: { remindersSent: { set: i.remindersSent } } }).catch(() => {})
      skipped++
      continue
    }
    sent++
  }
  return { considered: items.length, sent, skipped, mailConfigured: true }
}
