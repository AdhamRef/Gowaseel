import { json, requireAdminUser, route } from "@/server/http"
import { sampleLeads } from "@/server/quality/calibration"

/** A random sample to check by hand. Shows business contact details, so ADMIN only. */
export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN"])
  return json({ items: await sampleLeads(Object.fromEntries(req.nextUrl.searchParams)) })
})
