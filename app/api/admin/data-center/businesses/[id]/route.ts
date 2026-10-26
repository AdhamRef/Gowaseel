import { json, requireAdminUser, route } from "@/server/http"
import { adminBusinessDetail } from "@/server/datacenter/service"

export const GET = route<{ id: string }>(async (_req, { id }) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  return json(await adminBusinessDetail(id))
})
