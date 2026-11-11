import type { NextRequest } from "next/server"
import { json, requireUser, route } from "@/server/http"
import { claimPlans } from "@/server/plans/service"
import { planViewer } from "@/server/plans/viewer"

/** After signup/login: plans made anonymously in this browser move to the account. */
export const POST = route(async (req: NextRequest) => {
  const user = await requireUser()
  const { viewer } = await planViewer(req)
  const claimed = await claimPlans(user.id, viewer.anonHash)
  return json({ claimed })
})
