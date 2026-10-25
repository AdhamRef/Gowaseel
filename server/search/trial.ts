import { prisma } from "../db"
import { AppError } from "../errors"
import { writeAudit, hashIp } from "../audit"
import { getConfig } from "../config/adminConfig"
import { consumeRateLimit } from "../ratelimit"

/**
 * Guards for the FREE preview (SearchJob mode=PREVIEW) on real sources. Free
 * previews spend a shared, capped source allowance (e.g. Yellow Pages'
 * 3,000 requests/day), so they are limited platform-wide, per network and per
 * mailbox — paying customers must never be starved by throwaway sign-ups.
 * Demo-source jobs are exempt (they cost nothing).
 */

/** Common disposable-mail domains (not exhaustive — a cheap first filter). */
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "grr.la", "10minutemail.com", "10minutemail.net",
  "temp-mail.org", "tempmail.com", "tempmail.net", "tempmailo.com", "yopmail.com", "yopmail.net", "trashmail.com", "getnada.com",
  "dispostable.com", "maildrop.cc", "mintemail.com", "fakeinbox.com", "throwawaymail.com", "mohmal.com", "emailondeck.com",
  "mailnesia.com", "moakt.com", "tmail.ws", "tmpmail.org", "burnermail.io", "spamgourmet.com", "mailcatch.com", "inboxkitten.com",
])

/** One mailbox → one key: lowercase, no "+tag", and Gmail ignores dots. */
export function trialEmailKey(email: string): string {
  const [rawLocal, rawDomain = ""] = email.trim().toLowerCase().split("@")
  let local = rawLocal.split("+")[0]
  let domain = rawDomain
  if (domain === "googlemail.com") domain = "gmail.com"
  if (domain === "gmail.com") local = local.replace(/\./g, "")
  return `${local}@${domain}`
}

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] ?? ""
  return DISPOSABLE.has(domain) || [...DISPOSABLE].some((d) => domain.endsWith(`.${d}`))
}

function startOfUtcDay() {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/** Throws when this account may not start a real-data free preview now. Consumes the per-network slot. */
export async function assertTrialAllowed(userId: string, ip: string | null | undefined) {
  const cfg = await getConfig("search")
  const unavailable = "المعاينة المجانية مش متاحة حاليًا. تقدر تختار باقة وتبدأ حملتك على طول."
  if (cfg.maxTrialJobsPerDay === 0) throw new AppError("TRIAL_UNAVAILABLE", unavailable)

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } })
  const email = user?.email ?? ""
  if (!email || isDisposableEmail(email)) {
    throw new AppError("TRIAL_UNAVAILABLE", "المعاينة المجانية مش متاحة للإيميلات المؤقتة. سجّل بإيميلك الأساسي أو بحساب جوجل.")
  }
  const claimedElsewhere = await prisma.auditLog.findFirst({
    where: { entity: "TrialClaim", entityId: trialEmailKey(email), action: "TRIAL_CLAIMED", byUserId: { not: userId } },
    select: { id: true },
  })
  if (claimedElsewhere) throw new AppError("TRIAL_USED", "المعاينة المجانية اتستخدمت قبل كده بنفس الإيميل. تقدر تختار باقة وتكمّل.")

  const today = await prisma.searchJob.count({ where: { mode: "PREVIEW", isDemo: false, createdAt: { gte: startOfUtcDay() } } })
  if (today >= cfg.maxTrialJobsPerDay) {
    throw new AppError("TRIAL_BUSY", "المعاينات المجانية النهارده خلصت. جرّب بكرة، أو اختار باقة وابدأ على طول.")
  }
  if (ip) {
    const rl = await consumeRateLimit(`trial-ip:${hashIp(ip)}`, cfg.maxTrialsPerIpPerDay, 86_400)
    if (!rl.allowed) throw new AppError("TRIAL_BUSY", "اتعمل معاينات مجانية كتير من نفس الشبكة النهارده. جرّب بكرة، أو اختار باقة.")
  }
}

/** Remember which mailbox used a real-data free preview (once per account). */
export async function recordTrialClaim(userId: string, jobId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } })
  if (!user?.email) return
  const key = trialEmailKey(user.email)
  const mine = await prisma.auditLog.findFirst({ where: { entity: "TrialClaim", entityId: key, byUserId: userId }, select: { id: true } })
  if (!mine) await writeAudit({ actorId: userId, entity: "TrialClaim", entityId: key, action: "TRIAL_CLAIMED", meta: { jobId } })
}
