import { json, requireAdminUser, route } from "@/server/http"
import { qualityOverview } from "@/server/quality/report"

/** Recent campaigns with headline quality numbers (aggregates only). */
export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const limit = Number(req.nextUrl.searchParams.get("limit")) || 30
  return json({ items: await qualityOverview(limit) })
})
