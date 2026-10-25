import { getServerSession } from "next-auth"
import { NextResponse, type NextRequest } from "next/server"
import { ZodError, type ZodSchema } from "zod"
import { authOptions } from "@/lib/auth"
import { prisma } from "./db"
import { AppError, isAppError } from "./errors"
import { logger } from "./logger"
import { enforceRateLimit } from "./ratelimit"

/**
 * API route helpers. Identity and ROLE are always re-read from the database
 * (never trusted from the client or a stale token). Errors are mapped to a
 * stable JSON shape: { error: { code, message, details? } }.
 */

export interface SessionUser {
  id: string
  email: string
  name: string | null
  role: "CLIENT" | "OPERATOR" | "ADMIN"
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions)
  const id = (session?.user as { id?: string } | undefined)?.id
  if (!id || !/^[a-f0-9]{24}$/.test(id)) return null
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, name: true, role: true, accountStatus: true, deletedAt: true } })
  if (!user || user.deletedAt || (user.accountStatus && user.accountStatus !== "ACTIVE")) return null
  return { id: user.id, email: user.email, name: user.name, role: user.role }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser()
  if (!u) throw new AppError("UNAUTHENTICATED", "لازم تسجل دخول")
  return u
}

export async function requireAdminUser(roles: SessionUser["role"][] = ["ADMIN"]): Promise<SessionUser> {
  const u = await requireUser()
  if (!roles.includes(u.role)) throw new AppError("FORBIDDEN", "مش مسموحلك بالصفحة دي")
  return u
}

/**
 * Client IP for rate limits. The FIRST X-Forwarded-For entry is whatever the
 * client sent; the entry appended by our own proxy is the rightmost one
 * (TRUSTED_PROXY_HOPS proxies in front of the app, default 1).
 */
export function clientIp(req: NextRequest | Request): string | null {
  const h = req.headers
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1)
  return chain[Math.max(0, chain.length - hops)] || h.get("x-real-ip") || null
}

export async function parseJson<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    throw new AppError("VALIDATION_FAILED", "Body لازم يكون JSON")
  }
  return schema.parse(body)
}

export function idempotencyKey(req: Request): string {
  const k = req.headers.get("idempotency-key")
  if (!k) throw new AppError("VALIDATION_FAILED", "Idempotency-Key header مطلوب")
  return k
}

export function json(data: unknown, init?: number | ResponseInit) {
  const res = NextResponse.json(data, typeof init === "number" ? { status: init } : init)
  res.headers.set("Cache-Control", "no-store")
  return res
}

export function errorResponse(e: unknown) {
  if (isAppError(e)) {
    const res = json({ error: { code: e.code, message: e.message, details: e.details } }, e.status)
    const retry = e.details?.retryAfterSeconds
    if (typeof retry === "number") res.headers.set("Retry-After", String(retry))
    return res
  }
  if (e instanceof ZodError) {
    return json({ error: { code: "VALIDATION_FAILED", message: "البيانات المدخلة غير صحيحة", details: { issues: e.flatten() } } }, 400)
  }
  logger.error({ err: e instanceof Error ? { message: e.message, stack: e.stack } : e }, "unhandled API error")
  return json({ error: { code: "INTERNAL", message: "حصل خطأ غير متوقع. جرّب تاني." } }, 500)
}

type Ctx<P> = { params: Promise<P> }

/** Wrap a route handler with error mapping and a per-IP rate limit. */
export function route<P = Record<string, string>>(
  handler: (req: NextRequest, params: P) => Promise<Response>,
  opts: { rateLimit?: { limit: number; windowSeconds: number; key?: string } } = {},
) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      if (opts.rateLimit) {
        const ip = clientIp(req) ?? "unknown"
        await enforceRateLimit(`ip:${opts.rateLimit.key ?? new URL(req.url).pathname}:${ip}`, opts.rateLimit.limit, opts.rateLimit.windowSeconds)
      }
      const params = ctx?.params ? await ctx.params : ({} as P)
      return await handler(req, params)
    } catch (e) {
      return errorResponse(e)
    }
  }
}
