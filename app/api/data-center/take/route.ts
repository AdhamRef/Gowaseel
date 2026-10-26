import { idempotencyKey, json, requireUser, route } from "@/server/http"
import { takeLeads } from "@/server/datacenter/service"

/** Move leads from the data center into the customer's account as a campaign. */
export const POST = route(
  async (req) => {
    const user = await requireUser()
    const key = idempotencyKey(req)
    return json(await takeLeads(user.id, await req.json().catch(() => ({})), key))
  },
  { rateLimit: { limit: 20, windowSeconds: 60 } },
)
