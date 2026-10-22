import { json, requireUser, route } from "@/server/http"
import { setLessonProgress } from "@/server/course/service"

export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  const p = await setLessonProgress(user.id, id, await req.json().catch(() => ({})))
  return json({ progress: { completedAt: p.completedAt, checklistState: p.checklistState } })
})
