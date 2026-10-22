import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { rollbackPolicy, updatePolicy } from "@/server/providers/admin"
import { getActivePolicy } from "@/server/providers/routing"
import { prisma } from "@/server/db"

export const GET = route(async () => {
  await requireAdminUser()
  const [policy, versions] = await Promise.all([getActivePolicy(), prisma.routingPolicyVersion.findMany({ orderBy: { version: "desc" }, take: 30 })])
  return json({ policy, versions })
})

const patchBody = z.object({ patch: z.record(z.unknown()), confirm: z.boolean().optional(), reason: z.string().max(500).optional() })

/** Switch primary engine / fallback / mode / kill switch for NEW jobs (audited, versioned). */
export const PATCH = route(async (req) => {
  const admin = await requireAdminUser()
  const b = patchBody.parse(await req.json().catch(() => ({})))
  return json({ policy: await updatePolicy(admin, b.patch, { confirm: b.confirm, reason: b.reason }) })
})

const rollbackBody = z.object({ version: z.number().int().min(1), reason: z.string().trim().min(3).max(500) })

export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  const b = rollbackBody.parse(await req.json().catch(() => ({})))
  return json({ policy: await rollbackPolicy(admin, b.version, b.reason) })
})
