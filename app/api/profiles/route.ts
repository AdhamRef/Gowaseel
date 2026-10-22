import { json, requireUser, route } from "@/server/http"
import { createProfile, listProfiles } from "@/server/profiles/service"
import { enforceRateLimit } from "@/server/ratelimit"

export const GET = route(async () => {
  const user = await requireUser()
  return json({ items: await listProfiles(user.id) })
})

export const POST = route(async (req) => {
  const user = await requireUser()
  await enforceRateLimit(`profile-create:${user.id}`, 20, 3600)
  return json({ profile: await createProfile(user.id, await req.json().catch(() => ({}))) }, 201)
})
