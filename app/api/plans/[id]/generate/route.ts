import type { NextRequest } from "next/server"
import { z } from "zod"
import { json, route } from "@/server/http"
import { generatePlan } from "@/server/plans/service"
import { planViewer } from "@/server/plans/viewer"

const body = z.object({ regenerate: z.boolean().optional() })

/**
 * Configure the plan. At most one AI call per genuinely new set of answers;
 * a READY plan is returned as-is unless `regenerate` is asked for explicitly.
 */
export const POST = route<{ id: string }>(
  async (req: NextRequest, { id }) => {
    const { viewer } = await planViewer(req)
    const { regenerate } = body.parse(await req.json().catch(() => ({})))
    return json({ plan: await generatePlan(viewer, id, { regenerate }) })
  },
  { rateLimit: { limit: 20, windowSeconds: 3600, key: "plan-generate" } },
)
