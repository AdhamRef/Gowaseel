import { json, requireAdminUser, route } from "@/server/http"
import { simulateProviders } from "@/server/providers/admin"

/** Read-only comparison — never calls a vendor. */
export const POST = route(async (req) => {
  await requireAdminUser()
  return json(await simulateProviders(await req.json().catch(() => ({}))))
})
