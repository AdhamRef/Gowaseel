import { getSessionUser, json, route } from "@/server/http"
import { DEFAULT_COURSE_SLUG, getCourseOverview } from "@/server/course/service"

/** Public syllabus (no lesson bodies). Includes enrollment/progress when signed in. */
export const GET = route(async (req) => {
  const user = await getSessionUser()
  const slug = req.nextUrl.searchParams.get("slug") || DEFAULT_COURSE_SLUG
  return json(await getCourseOverview(slug, user?.id))
})
