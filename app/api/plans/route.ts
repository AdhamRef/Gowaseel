import type { NextRequest } from "next/server"
import { json, requireUser, route } from "@/server/http"
import { createPlan, listPlans } from "@/server/plans/service"
import { planViewer, withAnonCookie } from "@/server/plans/viewer"

/** Create a draft plan from the onboarding answers (no AI call). Visitors don't need an account. */
export const POST = route(
  async (req: NextRequest) => {
    const { viewer, newToken } = await planViewer(req, { issue: true })
    const plan = await createPlan(viewer, await req.json().catch(() => ({})))
    return withAnonCookie(json({ plan }, 201), newToken)
  },
  { rateLimit: { limit: 20, windowSeconds: 3600, key: "plan-create" } },
)

/** The signed-in user's saved plans (presentation only). */
export const GET = route(async () => {
  const user = await requireUser()
  return json({ plans: await listPlans(user.id) })
})
