import { json, requireUser, route } from "@/server/http"
import { createExport, exportRequestSchema } from "@/server/exports/build"

export const POST = route<{ id: string }>(async (req, { id }) => {
  const user = await requireUser()
  const { format } = exportRequestSchema.parse(await req.json().catch(() => ({})))
  const exp = await createExport(user.id, { listId: id }, format)
  return json({ export: { id: exp.id, status: exp.status, rowCount: exp.rowCount, excludedCount: exp.excludedCount, expiresAt: exp.expiresAt } }, 201)
})
