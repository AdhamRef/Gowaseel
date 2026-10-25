import { json, requireAdminUser, route } from "@/server/http"
import { calibrationReport } from "@/server/quality/calibration"

/** Configured thresholds vs. what manual reviews observed (not a statistical calibration). */
export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  return json({ report: await calibrationReport(Object.fromEntries(req.nextUrl.searchParams)) })
})
