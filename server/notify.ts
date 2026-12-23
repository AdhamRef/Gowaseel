import { prisma } from "./db"
import { logger } from "./logger"
import { BUSINESS } from "@/content/business"
import { waDigits } from "@/lib/whatsapp"
import type { BrandedEmail } from "@/lib/email"

/** Email-only extras: the in-app notification stays title + body. */
export type MailExtras = Pick<BrandedEmail, "ctaLabel" | "status" | "tone" | "facts" | "steps">

/**
 * In-app notification, plus best-effort email when SMTP is configured
 * (reuses the existing lib/email transport). Email failure never blocks.
 */
export async function notifyUser(args: { userId: string; type: string; title: string; body: string; link?: string; email?: boolean; mail?: MailExtras }) {
  const n = await prisma.notification.create({
    data: { userId: args.userId, type: args.type, title: args.title, body: args.body, link: args.link },
  })
  if (args.email && process.env.NODE_ENV !== "test" && mailConfigured()) {
    try {
      const user = await prisma.user.findUnique({ where: { id: args.userId }, select: { email: true } })
      if (user?.email) await sendBrandedMail({ to: user.email, title: args.title, body: args.body, link: args.link, kind: args.type, ...args.mail })
    } catch (e) {
      logger.warn({ err: e, type: args.type }, "notification email failed")
    }
  }
  return n
}

// ------------------------------ Mail (fail-soft) ------------------------------

export interface MailMessage {
  to: string
  subject: string
  html: string
  text: string
}
export type Mailer = (m: MailMessage) => Promise<boolean>

let testMailer: Mailer | null = null

/** Tests only: capture outgoing mail instead of using SMTP (null restores the real transport). */
export function setMailerForTests(m: Mailer | null) {
  testMailer = m
}

/** SMTP credentials present (or a test mailer installed). */
export function mailConfigured() {
  return !!testMailer || !!(process.env.EMAIL_SERVER_USER && process.env.EMAIL_SERVER_PASSWORD)
}

/**
 * Branded RTL email. Returns whether it was handed to the transport; never
 * throws (a broken SMTP setup is logged, the calling action continues).
 * `link` is an app path ("/admin/payments/…") or an absolute URL.
 */
export async function sendBrandedMail(m: { to: string; title: string; body: string; link?: string | null; kind: string; /** For the team, not a customer: no support line. */ internal?: boolean } & MailExtras): Promise<boolean> {
  if (!mailConfigured()) return false
  try {
    const { sendEmail, brandedEmail, emailFacts } = await import("@/lib/email")
    const appUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(/\/$/, "")
    const ctaUrl = m.link ? (/^https?:\/\//.test(m.link) ? m.link : `${appUrl}${m.link}`) : undefined
    const wa = m.internal ? null : waDigits(BUSINESS.whatsapp || BUSINESS.phone)
    const plain = [m.title, m.body, emailFacts(m.facts).map(([k, v]) => `${k}: ${v}`).join("\n"), (m.steps ?? []).map((s, i) => `${i + 1}. ${s}`).join("\n"), ctaUrl]
    const msg: MailMessage = {
      to: m.to,
      subject: m.title,
      html: brandedEmail({ title: m.title, body: m.body, ctaUrl, ctaLabel: m.ctaLabel, status: m.status, tone: m.tone, facts: m.facts, steps: m.steps, helpUrl: wa ? `https://wa.me/${wa}` : null }),
      text: plain.filter(Boolean).join("\n\n"),
    }
    const ok = testMailer ? await testMailer(msg) : await sendEmail(msg)
    if (!ok) logger.warn({ kind: m.kind }, "email not sent (SMTP rejected or not configured)")
    return ok
  } catch (e) {
    logger.warn({ err: e instanceof Error ? e.message : e, kind: m.kind }, "email failed")
    return false
  }
}
