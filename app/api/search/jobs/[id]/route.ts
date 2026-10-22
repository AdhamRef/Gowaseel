import { json, requireUser, route } from "@/server/http"
import { getOwnedJob } from "@/server/search/service"
import { prisma } from "@/server/db"

/** Job status for polling. Never exposes provider costs/snapshot to the customer. */
export const GET = route<{ id: string }>(async (_req, { id }) => {
  const user = await requireUser()
  const job = await getOwnedJob(user.id, id)
  const events = await prisma.searchJobEvent.findMany({
    where: { jobId: job.id },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { type: true, message: true, createdAt: true },
  })
  return json({
    job: {
      id: job.id, intent: job.intent, mode: job.mode, filters: job.filters, status: job.status, progress: job.progress,
      requestedCount: job.requestedCount, fulfilledCount: job.fulfilledCount, estimatedCost: job.estimatedCost,
      reservedCredits: job.reservedCredits, actualCharged: job.actualCharged, releasedCredits: job.releasedCredits,
      duplicateCount: job.duplicateCount, rejectedCount: job.rejectedCount, isDemo: job.isDemo, cancelRequested: job.cancelRequested,
      errorCode: job.errorCode, errorMessage: job.errorMessage, createdAt: job.createdAt, startedAt: job.startedAt, finishedAt: job.finishedAt,
      productMode: job.productMode ?? "BASIC", campaignName: job.campaignName, offerOverride: job.offerOverride, businessProfileId: job.businessProfileId ?? null,
      ai: job.productMode === "AI_PROSPECTING"
        ? {
            status: job.aiStatus, requested: job.aiRequested ?? 0, delivered: job.aiDelivered ?? 0, reserved: job.aiReserved ?? 0,
            charged: job.aiCharged ?? 0, released: job.aiReleased ?? 0, researchRequested: job.researchRequested ?? 0,
            researchDelivered: job.researchDelivered ?? 0, researchCharged: job.researchCharged ?? 0, errorMessage: job.aiErrorMessage,
          }
        : null,
    },
    events,
  })
})
