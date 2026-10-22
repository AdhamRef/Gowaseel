import { json, requireAdminUser, route } from "@/server/http"
import { providerConsole } from "@/server/providers/admin"

export const GET = route(async () => {
  await requireAdminUser()
  return json(await providerConsole())
})
