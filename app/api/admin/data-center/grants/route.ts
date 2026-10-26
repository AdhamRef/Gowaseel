import { json, requireAdminUser, route } from "@/server/http"
import { listGrants, upsertGrant } from "@/server/datacenter/service"

export const GET = route(async () => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  return json({ items: await listGrants() })
})

/** Give or change a customer's data center access (ADMIN only). */
export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  return json({ grant: await upsertGrant(admin, await req.json().catch(() => ({}))) })
})
