import { json, requireAdminUser, route } from "@/server/http"
import { funnelReport } from "@/server/analytics/report"
import { parseFunnelQuery } from "@/server/analytics/query"

/** Funnel report for the admin (revenue = approved payments only). */
export const GET = route(async (req) => {
  await requireAdminUser()
  return json(await funnelReport(parseFunnelQuery(new URL(req.url).searchParams)))
})
