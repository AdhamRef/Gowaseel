import { json, requireUser, route } from "@/server/http"
import { estimateSearch } from "@/server/search/service"
import { estimateAiSide, parseCampaignOptions } from "@/server/campaigns/options"

export const POST = route(async (req) => {
  const user = await requireUser()
  const body = await req.json().catch(() => ({}))
  const estimate = await estimateSearch(user.id, body)
  const campaign = parseCampaignOptions(body)
  const ai = campaign?.productMode === "AI_PROSPECTING"
    ? await estimateAiSide(user.id, estimate.requestedCount, campaign.deepResearchCount ?? 0, estimate.isDemo)
    : null
  return json({ ...estimate, ai })
})
