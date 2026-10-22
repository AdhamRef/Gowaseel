import { json, requireAdminUser, route } from "@/server/http"
import { runHealthCheck } from "@/server/providers/admin"

export const POST = route<{ key: string }>(async (_req, { key }) => {
  const admin = await requireAdminUser()
  return json(await runHealthCheck(admin, key))
})
