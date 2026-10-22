import { json, requireUser, route } from "@/server/http"
import { createList, listLists } from "@/server/lists"

export const GET = route(async () => {
  const user = await requireUser()
  return json({ items: await listLists(user.id) })
})

export const POST = route(async (req) => {
  const user = await requireUser()
  const list = await createList(user.id, await req.json().catch(() => ({})))
  return json({ list }, 201)
})
