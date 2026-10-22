import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { updateProvider } from "@/server/providers/admin"
import { prisma } from "@/server/db"

const body = z.object({ patch: z.record(z.unknown()), confirm: z.boolean().optional(), reason: z.string().max(500).optional() })

/** Change a provider's config for NEW jobs. High-risk changes require confirm+reason. */
export const PATCH = route<{ key: string }>(async (req, { key }) => {
  const admin = await requireAdminUser()
  const b = body.parse(await req.json().catch(() => ({})))
  const p = await updateProvider(admin, key, b.patch, { confirm: b.confirm, reason: b.reason })
  return json({ provider: p })
})

export const GET = route<{ key: string }>(async (_req, { key }) => {
  await requireAdminUser()
  const versions = await prisma.providerConfigVersion.findMany({ where: { providerKey: key }, orderBy: { version: "desc" }, take: 30 })
  return json({ versions })
})
