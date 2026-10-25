import { z } from "zod"
import { clientIp, json, requireUser, route } from "@/server/http"
import { enforceRateLimit } from "@/server/ratelimit"
import { getOwnedJob } from "@/server/search/service"
import { planPreviewUpgrade, upgradePreview } from "@/server/search/upgrade"
import { getWalletSummary } from "@/server/credits/wallet"
import { prisma } from "@/server/db"

const body = z.object({ targetCount: z.coerce.number().int().min(1).max(5000).optional().nullable() })

/** What upgrading this free preview would cost (shown before the customer confirms). */
export const GET = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  const job = await getOwnedJob(user.id, id)
  const t = Number(req.nextUrl.searchParams.get("target"))
  const [plan, wallet, next] = await Promise.all([
    planPreviewUpgrade(job, Number.isInteger(t) && t > 0 ? t : null),
    getWalletSummary(user.id),
    // Already upgraded? (same idempotency key as the POST) — link to the full campaign instead.
    prisma.searchJob.findUnique({ where: { idempotencyKey: `${user.id}:upgrade_${job.id}` }, select: { id: true } }),
  ])
  return json({ plan, wallet: { availableCredits: wallet.availableCredits, aiAvailable: wallet.aiAvailable }, nextJobId: next?.id ?? null })
})

/** Unlock the previewed companies and run the rest of the campaign (idempotent). */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  await enforceRateLimit(`preview-upgrade:${user.id}`, 20, 3600)
  const b = body.parse(await req.json().catch(() => ({})))
  return json(await upgradePreview(user.id, id, b.targetCount ?? null, { ip: clientIp(req) }), 201)
})
