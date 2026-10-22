import { json, requireUser, route } from "@/server/http"
import { addListItems, removeListItems } from "@/server/lists"

export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  return json(await addListItems(user.id, id, await req.json().catch(() => ({}))))
})

export const DELETE = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  return json(await removeListItems(user.id, id, await req.json().catch(() => ({}))))
})
