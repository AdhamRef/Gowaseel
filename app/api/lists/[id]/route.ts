import { z } from "zod"
import { json, requireUser, route } from "@/server/http"
import { deleteList, getListWithItems, updateList } from "@/server/lists"
import { presentResult } from "@/server/search/results"

const q = z.object({ page: z.coerce.number().int().min(1).max(1000).default(1), pageSize: z.coerce.number().int().min(5).max(100).default(50) })

export const GET = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  const { page, pageSize } = q.parse(Object.fromEntries(req.nextUrl.searchParams))
  const { list, total, results } = await getListWithItems(user.id, id, page, pageSize)
  return json({
    list: { id: list.id, name: list.name, description: list.description, createdAt: list.createdAt },
    total,
    page,
    pageSize,
    items: results.filter((r) => r.business.status !== "SUPPRESSED").map((r) => presentResult(r)),
  })
})

export const PATCH = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  return json({ list: await updateList(user.id, id, await req.json().catch(() => ({}))) })
})

export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  const user = await requireUser()
  await deleteList(user.id, id)
  return json({ ok: true })
})
