import { z } from "zod"
import { getConfig } from "../config/adminConfig"
import { getWalletSummary } from "../credits/wallet"
import { aiAvailability } from "../ai/engine"
import type { CampaignOptions } from "../search/service"

export const campaignOptionsSchema = z.object({
  productMode: z.enum(["BASIC", "AI_PROSPECTING"]).default("BASIC"),
  businessProfileId: z.string().regex(/^[a-f0-9]{24}$/).optional().nullable(),
  campaignName: z.string().trim().max(120).optional().nullable(),
  offerOverride: z.string().trim().max(300).optional().nullable(),
  deepResearchCount: z.coerce.number().int().min(0).max(200).optional().default(0),
  targetCount: z.coerce.number().int().min(1).max(5000).optional().nullable(),
})

/** `campaign` key of the job-creation body (absent = classic Basic search). */
export function parseCampaignOptions(body: unknown): CampaignOptions | undefined {
  const raw = (body as { campaign?: unknown } | null)?.campaign
  if (raw == null) return undefined
  return campaignOptionsSchema.parse(raw)
}

/** AI-side quote shown in the wizard before the customer confirms. */
export async function estimateAiSide(userId: string, requestedCount: number, deepResearchCount: number, isDemo: boolean) {
  const [cfg, wallet] = await Promise.all([getConfig("ai"), getWalletSummary(userId)])
  const avail = isDemo && cfg.mockForDemo ? { available: true, reason: null } : await aiAvailability(cfg)
  const research = cfg.deepResearchEnabled ? Math.min(deepResearchCount, cfg.maxDeepResearchPerCampaign, requestedCount) : 0
  return {
    available: avail.available,
    reason: avail.reason,
    aiNeeded: requestedCount,
    aiAvailable: wallet.aiAvailable,
    researchNeeded: research,
    researchAvailable: wallet.researchAvailable,
    deepResearchEnabled: cfg.deepResearchEnabled,
    maxDeepResearchPerCampaign: cfg.maxDeepResearchPerCampaign,
    maxLeadsPerCampaign: cfg.maxLeadsPerCampaign,
    canAfford: isDemo || (wallet.aiAvailable >= requestedCount && wallet.researchAvailable >= research),
  }
}
