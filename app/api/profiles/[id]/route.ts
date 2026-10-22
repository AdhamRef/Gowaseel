import { json, requireUser, route } from "@/server/http"
import { archiveProfile, getOwnedProfile, updateProfile } from "@/server/profiles/service"

type P = { id: string }

export const GET = route<P>(async (_req, { id }) => {
  const user = await requireUser()
  return json({ profile: await getOwnedProfile(user.id, id) })
})

export const PATCH = route<P>(async (req, { id }) => {
  const user = await requireUser()
  return json({ profile: await updateProfile(user.id, id, await req.json().catch(() => ({}))) })
})

export const DELETE = route<P>(async (_req, { id }) => {
  const user = await requireUser()
  await archiveProfile(user.id, id)
  return json({ ok: true })
})
