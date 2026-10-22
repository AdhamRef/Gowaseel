import { json, requireUser, route } from "@/server/http"
import { unlockResult } from "@/server/search/results"

export const POST = route<{ id: string }>(async (_req, { id }) => {
  const user = await requireUser()
  const r = await unlockResult(user.id, id)
  return json({ result: { id: r.id, visibility: r.visibility, chargedCredits: r.chargedCredits } })
})
