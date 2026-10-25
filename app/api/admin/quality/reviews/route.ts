import { json, requireAdminUser, route } from "@/server/http"
import { recordQualityReview } from "@/server/quality/calibration"

/** Record one manual quality judgement (never changes thresholds). */
export const POST = route(async (req) => {
  const admin = await requireAdminUser(["ADMIN"])
  const row = await recordQualityReview(admin, await req.json().catch(() => ({})))
  return json({ review: { id: row.id, sampleKey: row.sampleKey } }, 201)
})
