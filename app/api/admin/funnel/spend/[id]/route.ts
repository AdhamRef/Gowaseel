import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { writeAudit } from "@/server/audit"
import { AppError } from "@/server/errors"

export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  const admin = await requireAdminUser()
  if (!/^[a-f0-9]{24}$/.test(id)) throw new AppError("NOT_FOUND", "مش موجود")
  const row = await prisma.adSpend.findUnique({ where: { id } })
  if (!row) throw new AppError("NOT_FOUND", "مش موجود")
  await prisma.adSpend.delete({ where: { id } })
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "AdSpend", entityId: id, action: "AD_SPEND_DELETED", meta: { day: row.day, source: row.source, amountMinor: row.amountMinor } })
  return json({ ok: true })
})
