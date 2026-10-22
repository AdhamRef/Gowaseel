import { json, requireUser, route } from "@/server/http"
import { cancelSearchJob } from "@/server/search/service"

export const POST = route<{ id: string }>(async (_req, { id }) => {
  const user = await requireUser()
  const job = await cancelSearchJob(user.id, id)
  return json({ job: { id: job.id, status: job.status, cancelRequested: job.cancelRequested, releasedCredits: job.releasedCredits } })
})
