import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { decideMergeCandidate, importLicensedBusinesses } from "@/server/discovery/import"

/** Data quality: ambiguous identity matches awaiting review. */
export const GET = route(async () => {
  await requireAdminUser()
  const candidates = await prisma.businessMergeCandidate.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 50 })
  const ids = [...new Set(candidates.flatMap((c) => [c.existingBusinessId, c.incomingBusinessId]))]
  const businesses = await prisma.business.findMany({ where: { id: { in: ids } }, select: { id: true, displayName: true, address: true, phones: true, domain: true, categoryKey: true, districtKey: true, primarySource: true } })
  const byId = new Map(businesses.map((b) => [b.id, b]))
  const counts = await prisma.business.groupBy({ by: ["primarySource", "isDemo"], _count: { _all: true } })
  return json({
    candidates: candidates.map((c) => ({ ...c, existing: byId.get(c.existingBusinessId), incoming: byId.get(c.incomingBusinessId) })),
    businessCounts: counts.map((c) => ({ source: c.primarySource, isDemo: c.isDemo, count: c._count._all })),
  })
})

const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("MERGE_DECISION"), candidateId: z.string().regex(/^[a-f0-9]{24}$/), decision: z.enum(["MERGED", "KEPT_DISTINCT"]) }),
  z.object({ action: z.literal("IMPORT_LICENSED"), data: z.record(z.unknown()) }),
])

export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  const a = action.parse(await req.json().catch(() => ({})))
  if (a.action === "MERGE_DECISION") {
    await decideMergeCandidate(admin, a.candidateId, a.decision)
    return json({ ok: true })
  }
  return json(await importLicensedBusinesses(admin, a.data))
})
