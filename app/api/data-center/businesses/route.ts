import { json, requireUser, route } from "@/server/http"
import { customerBrowse } from "@/server/datacenter/service"

export const GET = route(
  async (req) => {
    const user = await requireUser()
    return json(await customerBrowse(user.id, Object.fromEntries(req.nextUrl.searchParams)))
  },
  { rateLimit: { limit: 120, windowSeconds: 60 } },
)
