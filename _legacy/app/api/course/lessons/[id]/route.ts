import { getSessionUser, json, route } from "@/server/http"
import { getLessonForUser } from "@/server/course/service"

/** Lesson content; entitlement checked (free-preview lessons are public). */
export const GET = route<{ id: string }>(async (_req, { id }) => {
  const user = await getSessionUser()
  return json(await getLessonForUser(user?.id ?? null, id))
})
