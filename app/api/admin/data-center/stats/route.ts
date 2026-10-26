import { json, requireAdminUser, route } from "@/server/http"
import { dataCenterStats } from "@/server/datacenter/service"

/** Data center overview: size, growth, coverage and breakdowns. */
export const GET = route(async () => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  return json(await dataCenterStats())
})
