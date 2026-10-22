import { z } from "zod"
import { json, parseJson, requireAdminUser, route } from "@/server/http"
import { rollbackProvider } from "@/server/providers/admin"

const schema = z.object({ version: z.number().int().min(1), reason: z.string().trim().min(3).max(500) })

export const POST = route<{ key: string }>(async (req, { key }) => {
  const admin = await requireAdminUser()
  const { version, reason } = await parseJson(req, schema)
  return json({ provider: await rollbackProvider(admin, key, version, reason) })
})
