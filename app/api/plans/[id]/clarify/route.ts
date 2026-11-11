import type { NextRequest } from "next/server"
import { z } from "zod"
import { json, route } from "@/server/http"
import { OBJECTIVES } from "@/server/plans/schema"
import { applyClarification } from "@/server/plans/service"
import { planViewer } from "@/server/plans/viewer"

const body = z.object({ objective: z.enum(OBJECTIVES) })

/** Answer the plan's one follow-up question (deterministic, no AI call). */
export const POST = route<{ id: string }>(async (req: NextRequest, { id }) => {
  const { viewer } = await planViewer(req)
  const { objective } = body.parse(await req.json().catch(() => ({})))
  return json({ plan: await applyClarification(viewer, id, objective) })
})
