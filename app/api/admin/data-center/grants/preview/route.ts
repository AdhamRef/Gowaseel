import { json, requireAdminUser, route } from "@/server/http"
import { previewScope } from "@/server/datacenter/service"

/** Live count for the grant dialog: records the chosen scope would show. */
export const POST = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  return json(await previewScope(await req.json().catch(() => ({}))))
})
