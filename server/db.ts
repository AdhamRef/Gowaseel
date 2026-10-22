import { Prisma, PrismaClient } from "@prisma/client"
import { prisma } from "@/lib/prisma"

export { prisma }

export type Tx = Prisma.TransactionClient

/**
 * Run an interactive transaction with retries on MongoDB write conflicts.
 * Prisma+MongoDB transactions require a replica set (Atlas provides one).
 */
export async function withTransaction<T>(
  fn: (tx: Tx) => Promise<T>,
  opts: { retries?: number; client?: PrismaClient } = {},
): Promise<T> {
  const client = opts.client ?? prisma
  const retries = opts.retries ?? 5
  let lastError: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await client.$transaction(fn, { maxWait: 10_000, timeout: 20_000 })
    } catch (e) {
      lastError = e
      if (!isRetryableTxError(e) || attempt === retries) throw e
      await new Promise((r) => setTimeout(r, 20 * 2 ** attempt + Math.random() * 30))
    }
  }
  throw lastError
}

export function isRetryableTxError(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2034") return true // write conflict / deadlock
  }
  const msg = e instanceof Error ? e.message : String(e)
  return /WriteConflict|TransientTransactionError|write conflict/i.test(msg)
}

export function isUniqueViolation(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
}
