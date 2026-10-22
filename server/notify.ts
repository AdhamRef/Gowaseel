import { prisma } from "./db"
import { logger } from "./logger"

/**
 * In-app notification, plus best-effort email when SMTP is configured
 * (reuses the existing lib/email transport). Email failure never blocks.
 */
export async function notifyUser(args: { userId: string; type: string; title: string; body: string; link?: string; email?: boolean }) {
  const n = await prisma.notification.create({
    data: { userId: args.userId, type: args.type, title: args.title, body: args.body, link: args.link },
  })
  if (args.email && process.env.NODE_ENV !== "test" && process.env.EMAIL_SERVER_USER && process.env.EMAIL_SERVER_PASSWORD) {
    try {
      const user = await prisma.user.findUnique({ where: { id: args.userId }, select: { email: true } })
      if (user?.email) {
        const { sendEmail, brandedEmail } = await import("@/lib/email")
        const appUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(/\/$/, "")
        await sendEmail({
          to: user.email,
          subject: args.title,
          html: brandedEmail({ title: args.title, body: args.body, ctaUrl: args.link ? `${appUrl}${args.link}` : undefined }),
          text: `${args.title}\n\n${args.body}`,
        })
      }
    } catch (e) {
      logger.warn({ err: e, type: args.type }, "notification email failed")
    }
  }
  return n
}
