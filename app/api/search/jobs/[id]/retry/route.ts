import { idempotencyKey, json, requireUser, route } from "@/server/http"
import { retrySearchJob } from "@/server/search/service"

/** Re-run remaining count as a NEW job with a new quote/reservation. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  const job = await retrySearchJob(user.id, id, idempotencyKey(req))
  return json({ job: { id: job.id, status: job.status, reservedCredits: job.reservedCredits } }, 201)
})
