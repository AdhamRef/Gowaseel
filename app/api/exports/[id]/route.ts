import { json, requireUser, route } from "@/server/http"
import { getExportDownload } from "@/server/exports/build"

/** Returns a short-lived signed download URL after an ownership check. */
export const GET = route<{ id: string }>(async (_req, { id }) => {
  const user = await requireUser()
  const { export: exp, url } = await getExportDownload(user.id, id)
  return json({ id: exp.id, url, expiresInSeconds: 300 })
})
