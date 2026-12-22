import type { NextRequest } from "next/server"
import { z } from "zod"
import { clientIp, json, route } from "@/server/http"
import { enforceRateLimit } from "@/server/ratelimit"
import { getPlan, getPlanCoverage, selectPlanPackage, updatePlanInputs } from "@/server/plans/service"
import { planViewer } from "@/server/plans/viewer"

/**
 * A plan as the customer may see it (never its private targeting config). Reopening never calls the AI.
 * Phase 1: `?include=coverage` adds the honest coverage estimate + 3 masked samples (rate-limited, cached).
 */
export const GET = route<{ id: string }>(async (req: NextRequest, { id }) => {
  const { viewer } = await planViewer(req)
  const plan = await getPlan(viewer, id)
  if (req.nextUrl.searchParams.get("include") !== "coverage") return json({ plan })
  await enforceRateLimit(`ip:plan-coverage:${clientIp(req) ?? "unknown"}`, 30, 3600)
  return json({ plan, coverage: await getPlanCoverage(viewer, id) })
})

const selectBody = z.object({ packageKey: z.string().regex(/^[a-z0-9-]{2,40}$/) }).strict()

/**
 * Edit answers (only before purchase). The plan goes back to draft; generating again is explicit.
 * Phase 1: a body of exactly `{ packageKey }` only records the package picked on the plan reveal.
 */
export const PUT = route<{ id: string }>(
  async (req: NextRequest, { id }) => {
    const { viewer } = await planViewer(req)
    const body = await req.json().catch(() => ({}))
    const pick = selectBody.safeParse(body)
    if (pick.success) return json({ plan: await selectPlanPackage(viewer, id, pick.data.packageKey) })
    return json({ plan: await updatePlanInputs(viewer, id, body) })
  },
  { rateLimit: { limit: 30, windowSeconds: 3600, key: "plan-edit" } },
)
