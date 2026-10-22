import { json, requireUser, route } from "@/server/http"
import { listProspects } from "@/server/search/results"

/** Leads the customer saved or worked on, across all campaigns. */
export const GET = route(async (req) => {
  const user = await requireUser()
  return json(await listProspects(user.id, Object.fromEntries(req.nextUrl.searchParams)))
})
