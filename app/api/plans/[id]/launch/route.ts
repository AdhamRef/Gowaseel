import { json, requireUser, route } from "@/server/http"
import { relaunchPlan } from "@/server/plans/launch"
import { AppError } from "@/server/errors"

/** «ابدأ الحملة» for a paid plan whose automatic start didn't happen (same exactly-once key). */
export const POST = route<{ id: string }>(
  async (_req, { id }) => {
    const user = await requireUser()
    if (!/^[a-f0-9]{24}$/.test(id)) throw new AppError("NOT_FOUND", "الخطة مش موجودة")
    const r = await relaunchPlan(user.id, id)
    if (r.status === "FAILED") throw new AppError("CONFLICT", r.reason)
    if (r.status === "SKIPPED") throw new AppError("CONFLICT", r.reason === "NOT_PAID" ? "الخطة دي لسه مادفعتش" : "الحملة دي مش محتاجة تبدأ تاني")
    return json({ jobId: r.jobId })
  },
  { rateLimit: { limit: 10, windowSeconds: 3600, key: "plan-launch" } },
)
