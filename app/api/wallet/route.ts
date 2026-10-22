import { json, requireUser, route } from "@/server/http"
import { getWalletSummary } from "@/server/credits/wallet"
import { getConfig } from "@/server/config/adminConfig"
import { getPaymentNextSteps } from "@/server/payments/next-step"

export const GET = route(async () => {
  const user = await requireUser()
  const [wallet, cfg, next] = await Promise.all([getWalletSummary(user.id), getConfig("search"), getPaymentNextSteps(user.id)])
  return json({
    ...wallet,
    trialRemaining: Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed),
    creditsPerRecord: cfg.creditsPerRecord,
    unlockCostCredits: cfg.unlockCostCredits,
    // Payment next steps (read-only): open order status and the campaign to resume after approval.
    openOrder: next.openOrder,
    resume: next.resume,
  })
})
