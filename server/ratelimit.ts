import { prisma, isUniqueViolation } from "./db"
import { AppError } from "./errors"

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAt: Date
}

/**
 * Fixed-window rate limiter stored in MongoDB (shared by all web/worker
 * instances; no Redis dependency). Each step is a single atomic operation.
 */
export async function consumeRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const now = new Date()
  for (let attempt = 0; attempt < 3; attempt++) {
    const inc = await prisma.rateLimitBucket.updateMany({
      where: { key, expiresAt: { gt: now }, count: { lt: limit } },
      data: { count: { increment: 1 } },
    })
    const bucket = await prisma.rateLimitBucket.findUnique({ where: { key } })
    if (inc.count === 1 && bucket) return { allowed: true, remaining: Math.max(0, limit - bucket.count), resetAt: bucket.expiresAt }
    if (bucket && bucket.expiresAt > now) {
      if (bucket.count >= limit) return { allowed: false, remaining: 0, resetAt: bucket.expiresAt }
      // A concurrent request created (or reset) the bucket between the two steps — retry the increment.
      continue
    }

    const expiresAt = new Date(now.getTime() + windowSeconds * 1000)
    if (bucket) {
      const reset = await prisma.rateLimitBucket.updateMany({
        where: { key, expiresAt: { lte: now } },
        data: { count: 1, windowStart: now, expiresAt },
      })
      if (reset.count === 1) return { allowed: true, remaining: limit - 1, resetAt: expiresAt }
      continue
    }
    try {
      await prisma.rateLimitBucket.create({ data: { key, count: 1, windowStart: now, expiresAt } })
      return { allowed: true, remaining: limit - 1, resetAt: expiresAt }
    } catch (e) {
      if (!isUniqueViolation(e)) throw e
    }
  }
  return { allowed: false, remaining: 0, resetAt: new Date(now.getTime() + windowSeconds * 1000) }
}

export async function enforceRateLimit(key: string, limit: number, windowSeconds: number) {
  const r = await consumeRateLimit(key, limit, windowSeconds)
  if (!r.allowed) {
    throw new AppError("RATE_LIMITED", "طلبات كتير في وقت قصير. استنى شوية وجرّب تاني.", {
      retryAfterSeconds: Math.max(1, Math.ceil((r.resetAt.getTime() - Date.now()) / 1000)),
    })
  }
  return r
}
