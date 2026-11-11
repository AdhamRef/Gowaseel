import type { NextRequest } from "next/server"
import { json, route } from "@/server/http"
import { getPlan, updatePlanInputs } from "@/server/plans/service"
import { planViewer } from "@/server/plans/viewer"

/** A plan as the customer may see it (never its private targeting config). Reopening never calls the AI. */
export const GET = route<{ id: string }>(async (req: NextRequest, { id }) => {
  const { viewer } = await planViewer(req)
  return json({ plan: await getPlan(viewer, id) })
})

/** Edit answers (only before purchase). The plan goes back to draft; generating again is explicit. */
export const PUT = route<{ id: string }>(
  async (req: NextRequest, { id }) => {
    const { viewer } = await planViewer(req)
    return json({ plan: await updatePlanInputs(viewer, id, await req.json().catch(() => ({}))) })
  },
  { rateLimit: { limit: 30, windowSeconds: 3600, key: "plan-edit" } },
)
