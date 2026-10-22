import type { CreditTransaction, CreditTxType, Prisma } from "@prisma/client"
import { prisma, withTransaction, isUniqueViolation, type Tx } from "../db"
import { AppError } from "../errors"

/**
 * Credit wallet + immutable ledger.
 *
 * Invariants (enforced here, verified by tests):
 *  - availableCredits >= 0 and reservedCredits >= 0 at all times.
 *  - Every wallet change has exactly one ledger row with a unique
 *    idempotencyKey; replays with the same key are no-ops.
 *  - wallet.available == sum(ledger.amount), wallet.reserved == sum(ledger.reservedDelta),
 *    per unit.
 *
 * Each change is a conditional atomic update (guards against going negative
 * under concurrency) plus the ledger insert, inside one transaction.
 */

/**
 * Units share one ledger. LEAD = the original credit balance (rows written
 * before Phase 1 have no `unit`); AI_INSIGHT / DEEP_RESEARCH are package
 * allowances with their own available/reserved counters on the wallet.
 */
export type CreditUnit = "LEAD" | "AI_INSIGHT" | "DEEP_RESEARCH"

const UNIT_FIELDS = {
  LEAD: { available: "availableCredits", reserved: "reservedCredits" },
  AI_INSIGHT: { available: "aiAvailable", reserved: "aiReserved" },
  DEEP_RESEARCH: { available: "researchAvailable", reserved: "researchReserved" },
} as const

/** Ledger filter for one unit (missing unit = LEAD). */
export function unitWhere(unit: CreditUnit): Prisma.CreditTransactionWhereInput {
  return unit === "LEAD" ? { OR: [{ unit: { isSet: false } }, { unit: null }, { unit: "LEAD" }] } : { unit }
}

export interface CreditChange {
  userId: string
  /** Defaults to LEAD. */
  unit?: CreditUnit
  type: CreditTxType
  /** Signed change to the unit's available balance. */
  availableDelta: number
  /** Signed change to the unit's reserved balance. */
  reservedDelta?: number
  idempotencyKey: string
  referenceType?: string
  referenceId?: string
  reason?: string
  metadata?: Record<string, unknown>
  createdById?: string
}

export interface CreditResult {
  applied: boolean
  transaction: CreditTransaction
}

export async function ensureWallet(userId: string, tx?: Tx) {
  const client = tx ?? prisma
  const existing = await client.wallet.findUnique({ where: { userId } })
  if (existing) return existing
  try {
    return await client.wallet.create({ data: { userId } })
  } catch (e) {
    if (isUniqueViolation(e)) {
      const w = await client.wallet.findUnique({ where: { userId } })
      if (w) return w
    }
    throw e
  }
}

function insufficientMessage(unit: CreditUnit) {
  if (unit === "AI_INSIGHT") return "رصيد تحليلات الذكاء الاصطناعي مش كفاية"
  if (unit === "DEEP_RESEARCH") return "رصيد البحث المتعمق مش كفاية"
  return "رصيدك مش كفاية"
}

async function applyInTx(tx: Tx, change: CreditChange): Promise<CreditResult> {
  if (!Number.isInteger(change.availableDelta) || !Number.isInteger(change.reservedDelta ?? 0)) {
    throw new AppError("VALIDATION_FAILED", "Credit amounts must be integers")
  }
  const reservedDelta = change.reservedDelta ?? 0
  const unit = change.unit ?? "LEAD"
  const f = UNIT_FIELDS[unit]
  const prior = await tx.creditTransaction.findUnique({ where: { idempotencyKey: change.idempotencyKey } })
  if (prior) {
    if (prior.userId !== change.userId) throw new AppError("CONFLICT", "Idempotency key reused for another user")
    return { applied: false, transaction: prior }
  }
  await ensureWallet(change.userId, tx)
  if (unit !== "LEAD") {
    // Older wallets lack the allowance fields: initialise to 0 so the
    // conditional increment below behaves exactly like the LEAD counters.
    for (const field of [f.available, f.reserved]) {
      await tx.wallet.updateMany({ where: { userId: change.userId, [field]: { isSet: false } }, data: { [field]: 0 } })
    }
  }

  const where: Prisma.WalletWhereInput = { userId: change.userId }
  if (change.availableDelta < 0) Object.assign(where, { [f.available]: { gte: -change.availableDelta } })
  if (reservedDelta < 0) Object.assign(where, { [f.reserved]: { gte: -reservedDelta } })

  const updated = await tx.wallet.updateMany({
    where,
    data: {
      [f.available]: { increment: change.availableDelta },
      [f.reserved]: { increment: reservedDelta },
    },
  })
  if (updated.count !== 1) {
    throw new AppError(
      change.availableDelta < 0 ? "INSUFFICIENT_CREDITS" : "CONFLICT",
      change.availableDelta < 0 ? insufficientMessage(unit) : "الرصيد المحجوز غير كافي",
    )
  }
  const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId: change.userId } })
  const transaction = await tx.creditTransaction.create({
    data: {
      userId: change.userId,
      type: change.type,
      ...(unit === "LEAD" ? {} : { unit }),
      amount: change.availableDelta,
      reservedDelta,
      availableAfter: (wallet[f.available] as number | null) ?? 0,
      reservedAfter: (wallet[f.reserved] as number | null) ?? 0,
      idempotencyKey: change.idempotencyKey,
      referenceType: change.referenceType,
      referenceId: change.referenceId,
      reason: change.reason,
      metadata: (change.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      createdById: change.createdById,
    },
  })
  return { applied: true, transaction }
}

/**
 * Apply a credit change. Pass `tx` to compose with a larger transaction
 * (e.g. payment fulfillment); otherwise runs in its own retrying transaction.
 */
export async function applyCreditChange(change: CreditChange, tx?: Tx): Promise<CreditResult> {
  if (tx) return applyInTx(tx, change)
  try {
    return await withTransaction((t) => applyInTx(t, change))
  } catch (e) {
    // A concurrent replay with the same key won the race: return its row.
    if (isUniqueViolation(e)) {
      const prior = await prisma.creditTransaction.findUnique({ where: { idempotencyKey: change.idempotencyKey } })
      if (prior) return { applied: false, transaction: prior }
    }
    throw e
  }
}

export async function grantCredits(
  args: { userId: string; unit?: CreditUnit; amount: number; type: "PURCHASE" | "COURSE_GRANT" | "TRIAL_GRANT" | "REFUND"; idempotencyKey: string; referenceType?: string; referenceId?: string; reason?: string; createdById?: string },
  tx?: Tx,
) {
  if (args.amount <= 0) throw new AppError("VALIDATION_FAILED", "Grant amount must be positive")
  return applyCreditChange({ ...args, availableDelta: args.amount }, tx)
}

/** Idempotency-key suffix per unit (LEAD keeps the original keys). */
const unitKey = (unit: CreditUnit) => (unit === "LEAD" ? "" : unit === "AI_INSIGHT" ? ":ai" : ":research")

type JobUnitArgs = { userId: string; amount: number; jobId: string; unit?: CreditUnit }

export function reserveCredits(args: JobUnitArgs, tx?: Tx) {
  const unit = args.unit ?? "LEAD"
  return applyCreditChange(
    {
      userId: args.userId, unit, type: "RESERVE", availableDelta: -args.amount, reservedDelta: args.amount,
      idempotencyKey: `job:${args.jobId}${unitKey(unit)}:reserve`, referenceType: "SearchJob", referenceId: args.jobId,
    },
    tx,
  )
}

/** Convert reserved credits into a final charge. */
export function captureCredits(args: JobUnitArgs, tx?: Tx) {
  const unit = args.unit ?? "LEAD"
  return applyCreditChange(
    {
      userId: args.userId, unit, type: "CAPTURE", availableDelta: 0, reservedDelta: -args.amount,
      idempotencyKey: `job:${args.jobId}${unitKey(unit)}:capture`, referenceType: "SearchJob", referenceId: args.jobId,
      metadata: { captured: args.amount },
    },
    tx,
  )
}

/** Return unused reserved credits to the available balance. */
export function releaseCredits(args: JobUnitArgs, tx?: Tx) {
  const unit = args.unit ?? "LEAD"
  return applyCreditChange(
    {
      userId: args.userId, unit, type: "RELEASE", availableDelta: args.amount, reservedDelta: -args.amount,
      idempotencyKey: `job:${args.jobId}${unitKey(unit)}:release`, referenceType: "SearchJob", referenceId: args.jobId,
    },
    tx,
  )
}

export async function adminAdjustCredits(
  args: { userId: string; amount: number; reason: string; adminId: string; idempotencyKey: string; unit?: CreditUnit },
  tx?: Tx,
) {
  if (!args.reason?.trim()) throw new AppError("VALIDATION_FAILED", "سبب التعديل مطلوب")
  if (args.amount === 0) throw new AppError("VALIDATION_FAILED", "Amount must be non-zero")
  return applyCreditChange(
    {
      userId: args.userId, unit: args.unit, type: "ADMIN_ADJUSTMENT", availableDelta: args.amount,
      idempotencyKey: args.idempotencyKey, reason: args.reason, createdById: args.adminId,
      referenceType: "AdminAdjustment",
    },
    tx,
  )
}

export async function getWalletSummary(userId: string) {
  const wallet = await ensureWallet(userId)
  return {
    availableCredits: wallet.availableCredits,
    reservedCredits: wallet.reservedCredits,
    trialPreviewsUsed: wallet.trialPreviewsUsed,
    aiAvailable: wallet.aiAvailable ?? 0,
    aiReserved: wallet.aiReserved ?? 0,
    researchAvailable: wallet.researchAvailable ?? 0,
    researchReserved: wallet.researchReserved ?? 0,
  }
}

/** Ledger/wallet reconciliation for one user (admin + tests). */
export async function reconcileWallet(userId: string) {
  const wallet = await ensureWallet(userId)
  const sum = async (unit: CreditUnit) => {
    const agg = await prisma.creditTransaction.aggregate({ where: { userId, ...unitWhere(unit) }, _sum: { amount: true, reservedDelta: true } })
    return { available: agg._sum.amount ?? 0, reserved: agg._sum.reservedDelta ?? 0 }
  }
  const [lead, ai, research] = await Promise.all([sum("LEAD"), sum("AI_INSIGHT"), sum("DEEP_RESEARCH")])
  const units = {
    AI_INSIGHT: { wallet: { available: wallet.aiAvailable ?? 0, reserved: wallet.aiReserved ?? 0 }, ledger: ai },
    DEEP_RESEARCH: { wallet: { available: wallet.researchAvailable ?? 0, reserved: wallet.researchReserved ?? 0 }, ledger: research },
  }
  const unitsConsistent = Object.values(units).every((u) => u.wallet.available === u.ledger.available && u.wallet.reserved === u.ledger.reserved)
  return {
    walletAvailable: wallet.availableCredits,
    walletReserved: wallet.reservedCredits,
    ledgerAvailable: lead.available,
    ledgerReserved: lead.reserved,
    units,
    consistent: lead.available === wallet.availableCredits && lead.reserved === wallet.reservedCredits && unitsConsistent,
  }
}
