import { json, requireAdminUser, route } from "@/server/http"
import { adminBrowse } from "@/server/datacenter/service"

export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  return json(await adminBrowse(Object.fromEntries(req.nextUrl.searchParams)))
})
