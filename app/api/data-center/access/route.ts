import { json, requireUser, route } from "@/server/http"
import { getAccess } from "@/server/datacenter/service"

export const GET = route(async () => {
  const user = await requireUser()
  return json({ access: await getAccess(user.id) })
})
