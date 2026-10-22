import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { writeAudit } from "@/server/audit"
import { adSpendSchema, parseFunnelQuery } from "@/server/analytics/query"

/** Ad spend entered manually (for cost per approved customer). */
export const GET = route(async (req) => {
  await requireAdminUser()
  const q = parseFunnelQuery(new URL(req.url).searchParams)
  const items = await prisma.adSpend.findMany({ where: { day: { gte: q.from, lt: q.to } }, orderBy: { day: "desc" }, take: 500 })
  return json({ items })
})

export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  const d = adSpendSchema.parse(await req.json().catch(() => ({})))
  const row = await prisma.adSpend.create({ data: { day: new Date(`${d.day}T00:00:00Z`), source: d.source, amountMinor: d.amountMinor, note: d.note || null, createdById: admin.id } })
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "AdSpend", entityId: row.id, action: "AD_SPEND_ADDED", meta: d })
  return json({ item: row }, 201)
})
