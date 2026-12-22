import { json, requireUser, route } from "@/server/http"
import { getWalletSummary } from "@/server/credits/wallet"
import { getConfig } from "@/server/config/adminConfig"
import { prisma } from "@/server/db"
import { paymentQueueSummary } from "@/server/payments/alerts"
import { setWhatsappPreference } from "@/server/whatsapp"

export const GET = route(async () => {
  const user = await requireUser()
  const [wallet, cfg, unread, prefs, paymentQueue] = await Promise.all([
    getWalletSummary(user.id),
    getConfig("search"),
    prisma.notification.count({ where: { userId: user.id, OR: [{ readAt: null }, { readAt: { isSet: false } }] } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { phone: true, whatsappOptIn: true } }),
    // Phase 1: the admin shell badge (pending proofs + oldest waiting age). Admins only.
    user.role === "ADMIN" ? paymentQueueSummary() : Promise.resolve(null),
  ])
  return json({
    user,
    wallet: { ...wallet, trialRemaining: Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed) },
    unreadNotifications: unread,
    /** Phase 1: the customer's own WhatsApp preference. */
    whatsapp: { phone: prefs?.phone ?? null, optIn: prefs?.whatsappOptIn ?? false },
    ...(paymentQueue ? { paymentQueue } : {}),
  })
})

/** Phase 1: set/clear the optional WhatsApp number + opt-in (Google sign-ups skip the signup form). */
export const PATCH = route(
  async (req) => {
    const user = await requireUser()
    const choice = await setWhatsappPreference(user.id, await req.json().catch(() => ({})))
    return json({ whatsapp: { phone: choice.phone, optIn: choice.whatsappOptIn } })
  },
  { rateLimit: { limit: 20, windowSeconds: 3600, key: "me-whatsapp" } },
)
