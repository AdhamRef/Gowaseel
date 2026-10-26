import { json, requireAdminUser, route } from "@/server/http"
import { revokeGrant } from "@/server/datacenter/service"

/** Revoke access. Leads the customer already took stay in their account. */
export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  const admin = await requireAdminUser()
  return json({ grant: await revokeGrant(admin, id) })
})
