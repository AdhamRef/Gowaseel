import { randomBytes } from "crypto"
import type { Prisma } from "@prisma/client"
import { prisma, isUniqueViolation, type Tx } from "../db"
import { logger } from "../logger"
import { ANON_COOKIE, CONSENT_COOKIE, parseConsent, sanitizeProps, utmFromAttribution, type EventUtm, type FunnelEvent } from "./events"
import { parseVariants, type Variants } from "@/lib/experiments"
import { parseAttribution } from "@/lib/public/utm"

/**
 * First-party event store. Exactly-once is enforced by a unique `dedupeKey`
 * ("payment_approved:<orderId>", "first_campaign_completed:<userId>", …);
 * a duplicate insert is reported, never thrown.
 */
export interface EventInput {
  name: FunnelEvent
  source: "client" | "server"
  dedupeKey?: string
  userId?: string | null
  anonymousId?: string | null
  sessionId?: string | null
  path?: string | null
  props?: unknown
  utm?: EventUtm | null
  variants?: Partial<Variants> | null
}

const ANON_RE = /^[A-Za-z0-9_-]{8,64}$/
export const validAnonId = (v: unknown): v is string => typeof v === "string" && ANON_RE.test(v)

export async function recordEvent(e: EventInput, tx?: Tx): Promise<{ recorded: boolean }> {
  const db = tx ?? prisma
  try {
    await db.analyticsEvent.create({
      data: {
        name: e.name,
        source: e.source,
        dedupeKey: e.dedupeKey ?? `${e.name}:${randomBytes(12).toString("hex")}`,
        userId: e.userId && /^[a-f0-9]{24}$/.test(e.userId) ? e.userId : null,
        anonymousId: validAnonId(e.anonymousId) ? e.anonymousId : null,
        sessionId: validAnonId(e.sessionId) ? e.sessionId : null,
        path: e.path ? e.path.slice(0, 200) : null,
        props: sanitizeProps(e.props) as Prisma.InputJsonValue,
        ...(e.utm ? { utm: e.utm as unknown as Prisma.InputJsonValue } : {}),
        ...(e.variants && Object.keys(e.variants).length ? { variants: e.variants as Prisma.InputJsonValue } : {}),
      },
    })
    return { recorded: true }
  } catch (err) {
    if (isUniqueViolation(err)) return { recorded: false }
    throw err
  }
}

/**
 * Server-side business event that must never break the action it describes
 * (checkout, proof upload, campaign settlement, export). Errors are logged.
 */
export async function trackServer(name: FunnelEvent, e: Omit<EventInput, "name" | "source">) {
  try {
    const ctx = e.userId ? await userContext(e.userId) : null
    return await recordEvent({ ...e, name, source: "server", utm: e.utm ?? ctx?.utm ?? null, variants: e.variants ?? ctx?.variants ?? null })
  } catch (err) {
    logger.warn({ err, name }, "analytics event failed")
    return { recorded: false }
  }
}

/** Stored attribution of a user → event utm + experiment variants (for funnel filters). */
export async function userContext(userId: string, tx?: Tx): Promise<{ utm: EventUtm | null; variants: Partial<Variants> | null }> {
  const db = tx ?? prisma
  const u = await db.user.findUnique({ where: { id: userId }, select: { attribution: true } })
  const a = (u?.attribution ?? null) as { utm?: unknown; variants?: unknown } | null
  return {
    utm: (a?.utm as EventUtm | undefined) ?? null,
    variants: (a?.variants as Partial<Variants> | undefined) ?? null,
  }
}

/** Anonymous history → user, once they sign up / sign in (identity stitching). */
export async function stitchIdentity(userId: string, anonymousId: string | null | undefined) {
  if (!validAnonId(anonymousId) || !/^[a-f0-9]{24}$/.test(userId)) return 0
  const res = await prisma.analyticsEvent.updateMany({
    where: { anonymousId, OR: [{ userId: null }, { userId: { isSet: false } }] },
    data: { userId },
  })
  return res.count
}

/**
 * Attribution snapshot from the request cookies (UTM first/last touch,
 * experiment variants). Stored on the user at signup and on every order.
 */
export function attributionFromCookies(get: (name: string) => string | undefined) {
  const attr = parseAttribution(get("gw_attr"))
  const variants = parseVariants(get("gw_exp"))
  if (!attr && !Object.keys(variants).length) return null
  return {
    first: attr?.first ?? null,
    last: attr?.last ?? null,
    utm: utmFromAttribution(attr),
    variants,
  }
}

const META_ID_RE = /^fb\.\d\.\d{10,16}\.[A-Za-z0-9_-]{1,200}$/

/**
 * Everything a server event / order needs from the request cookies:
 * attribution snapshot (+ consent flags and Meta browser ids ONLY when the
 * visitor allowed marketing) and the anonymous id for identity stitching.
 */
export function requestContext(get: (name: string) => string | undefined) {
  const consent = parseConsent(get(CONSENT_COOKIE)) ?? { analytics: false, marketing: false }
  const base = attributionFromCookies(get)
  const fbp = consent.marketing ? get("_fbp") : undefined
  const fbc = consent.marketing ? get("_fbc") : undefined
  return {
    consent,
    anonymousId: consent.analytics && validAnonId(get(ANON_COOKIE)) ? get(ANON_COOKIE)! : null,
    attribution: {
      ...(base ?? {}),
      consent,
      ...(fbp && META_ID_RE.test(fbp) ? { fbp } : {}),
      ...(fbc && META_ID_RE.test(fbc) ? { fbc } : {}),
    },
  }
}

/**
 * New account (email or Google): save attribution on the user, record
 * registration_completed once, and stitch the visitor's anonymous history.
 */
export async function onRegistered(userId: string, get: (name: string) => string | undefined, method: "email" | "google") {
  try {
    const ctx = requestContext(get)
    const { consent: _c, fbp: _p, fbc: _f, ...stored } = ctx.attribution as Record<string, unknown>
    await prisma.user.update({ where: { id: userId }, data: { attribution: stored as Prisma.InputJsonValue } })
    await recordEvent({
      name: "registration_completed", source: "server", dedupeKey: `registration_completed:${userId}`, userId, anonymousId: ctx.anonymousId,
      props: { method }, utm: (stored.utm as EventUtm | null) ?? null, variants: (stored.variants as Partial<Variants>) ?? null,
    })
    await stitchIdentity(userId, ctx.anonymousId)
    // Phase 1: Meta CompleteRegistration (CAPI) — marketing consent only; same event id as the browser Pixel.
    const a = ctx.attribution as { consent?: { analytics?: boolean; marketing?: boolean }; fbp?: string; fbc?: string }
    if (a.consent?.marketing) {
      const { sendMetaCompleteRegistration } = await import("./meta")
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } })
      await sendMetaCompleteRegistration({ userId, email: u?.email ?? null, consent: { consent: a.consent, fbp: a.fbp ?? null, fbc: a.fbc ?? null } })
    }
  } catch (err) {
    logger.warn({ err }, "registration analytics failed")
  }
}
