import { json, requireUser, route } from "@/server/http"
import { listJobResults } from "@/server/search/results"

export const GET = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  const { job, ...rest } = await listJobResults(user.id, id, Object.fromEntries(req.nextUrl.searchParams))
  return json({ jobId: job.id, isDemo: job.isDemo, status: job.status, ...rest })
})
