import { json, requireUser, route } from "@/server/http"
import { getWalletSummary } from "@/server/credits/wallet"
import { getConfig } from "@/server/config/adminConfig"
import { prisma } from "@/server/db"

export const GET = route(async () => {
  const user = await requireUser()
  const [wallet, cfg, unread] = await Promise.all([
    getWalletSummary(user.id),
    getConfig("search"),
    prisma.notification.count({ where: { userId: user.id, OR: [{ readAt: null }, { readAt: { isSet: false } }] } }),
  ])
  return json({
    user,
    wallet: { ...wallet, trialRemaining: Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed) },
    unreadNotifications: unread,
  })
})
