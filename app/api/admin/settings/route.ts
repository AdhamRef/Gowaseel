import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { getConfig, listConfigVersions, setConfig } from "@/server/config/adminConfig"

const keySchema = z.enum(["search", "payments.vodafoneCash", "ai", "audience", "payments.paymob", "support"])

/** Admin-configurable settings (search/credits rules, Vodafone Cash). Versioned + audited. */
export const GET = route(async (req) => {
  await requireAdminUser()
  const key = keySchema.parse(req.nextUrl.searchParams.get("key"))
  const [value, versions] = await Promise.all([getConfig(key), listConfigVersions(key)])
  return json({ key, value, versions })
})

const putBody = z.object({ key: keySchema, value: z.record(z.unknown()), reason: z.string().trim().min(3).max(500) })

export const PUT = route(async (req) => {
  const admin = await requireAdminUser()
  const b = putBody.parse(await req.json().catch(() => ({})))
  const row = await setConfig(b.key, b.value, admin, b.reason)
  return json({ key: row.key, version: row.version, value: row.value })
})
