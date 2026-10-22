import { createHash } from "crypto"
import type { Prisma } from "@prisma/client"
import { prisma, type Tx } from "./db"
import { logger } from "./logger"

export interface AuditInput {
  actorId?: string | null
  actorRole?: string | null
  entity: string
  entityId: string
  action: string
  meta?: Record<string, unknown>
  ip?: string | null
}

/** IPs are stored only as a salted hash (abuse investigation, not tracking). */
export function hashIp(ip: string | null | undefined) {
  if (!ip) return null
  const salt = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "gowasel"
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24)
}

export async function writeAudit(input: AuditInput, tx?: Tx) {
  const client = tx ?? prisma
  try {
    await client.auditLog.create({
      data: {
        entity: input.entity,
        entityId: input.entityId,
        action: input.action,
        meta: (input.meta ?? {}) as Prisma.InputJsonValue,
        byUserId: input.actorId ?? null,
        actorRole: input.actorRole ?? null,
        ipHash: hashIp(input.ip),
      },
    })
  } catch (e) {
    // Inside a transaction the failure must propagate so the change rolls back.
    if (tx) throw e
    logger.error({ err: e, action: input.action, entity: input.entity }, "audit write failed")
  }
}
