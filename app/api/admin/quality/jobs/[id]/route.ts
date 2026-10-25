import { json, requireAdminUser, route } from "@/server/http"
import { jobQualityReport } from "@/server/quality/report"

/** Quality report for one campaign and its batches — counts and percentages, no contact data. */
export const GET = route<{ id: string }>(async (_req, { id }) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  return json({ report: await jobQualityReport(id) })
})
