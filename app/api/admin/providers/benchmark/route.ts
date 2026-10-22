import { json, requireAdminUser, route } from "@/server/http"
import { runBenchmark } from "@/server/providers/admin"
import { enforceRateLimit } from "@/server/ratelimit"

/** Small bounded LIVE benchmark (≤20 records, admin-confirmed budget). */
export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  await enforceRateLimit(`benchmark:${admin.id}`, 10, 3600)
  return json(await runBenchmark(admin, await req.json().catch(() => ({}))))
})
