import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { AppError } from "@/server/errors"
import { finalizeJob } from "@/server/search/service"
import { writeAudit } from "@/server/audit"

export const GET = route<{ id: string }>(async (_req, { id }) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  if (!/^[a-f0-9]{24}$/.test(id)) throw new AppError("NOT_FOUND", "غير موجود")
  const job = await prisma.searchJob.findUnique({ where: { id } })
  if (!job) throw new AppError("NOT_FOUND", "غير موجود")
  const [events, costs] = await Promise.all([
    prisma.searchJobEvent.findMany({ where: { jobId: id }, orderBy: { createdAt: "asc" }, take: 200 }),
    prisma.providerCostEvent.findMany({ where: { searchJobId: id }, orderBy: { createdAt: "asc" } }),
  ])
  return json({ job, events, costs })
})

/** Admin cancel: queued jobs settle immediately; running jobs stop at the next batch. */
export const POST = route<{ id: string }>(async (_req, { id }) => {
  const admin = await requireAdminUser()
  const job = await prisma.searchJob.findUnique({ where: { id } })
  if (!job) throw new AppError("NOT_FOUND", "غير موجود")
  if (job.status === "QUEUED") await finalizeJob(id, "CANCELLED", { errorCode: "CANCELLED_BY_ADMIN" })
  else if (job.status === "RUNNING") await prisma.searchJob.update({ where: { id }, data: { cancelRequested: true } })
  else throw new AppError("INVALID_TRANSITION", "البحث منتهي")
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "SearchJob", entityId: id, action: "JOB_CANCELLED_BY_ADMIN" })
  return json({ ok: true })
})
