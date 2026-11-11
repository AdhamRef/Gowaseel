import { json, requireUser, route } from "@/server/http"
import { getOwnedJob } from "@/server/search/service"
import { prisma } from "@/server/db"
import { relaxationSuggestions } from "@/server/validation/relax"

const isTerminalStatus = (s: string) => s === "PARTIAL" || s === "FAILED" || s === "COMPLETED"

/** Validation outcome counts only — provider costs stay internal. */
function qualitySummary(metrics: unknown) {
  const m = (metrics ?? {}) as { exclusions?: Record<string, number>; lowerConfidence?: number }
  return { exclusions: m.exclusions ?? {}, lowerConfidence: m.lowerConfidence ?? 0 }
}

/** A plan campaign's search phrases are internal configuration (the customer chose types + area, not phrases). */
function publicFilters(filters: unknown, fromPlan: boolean) {
  if (!fromPlan || !filters || typeof filters !== "object") return filters
  const { searchTerms: _t, keywordsNormalized: _k, ...rest } = filters as Record<string, unknown>
  return rest
}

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
      id: job.id, intent: job.intent, mode: job.mode, filters: publicFilters(job.filters, !!job.audiencePlanId), status: job.status, progress: job.progress,
      requestedCount: job.requestedCount, fulfilledCount: job.fulfilledCount, estimatedCost: job.estimatedCost,
      reservedCredits: job.reservedCredits, actualCharged: job.actualCharged, releasedCredits: job.releasedCredits,
      duplicateCount: job.duplicateCount, rejectedCount: job.rejectedCount, isDemo: job.isDemo, cancelRequested: job.cancelRequested,
      errorCode: job.errorCode, errorMessage: job.errorMessage, createdAt: job.createdAt, startedAt: job.startedAt, finishedAt: job.finishedAt,
      quality: qualitySummary(job.providerMetrics),
      // Proposed (never applied) relaxations when the campaign ended short because of hard filters.
      relaxSuggestions: isTerminalStatus(job.status) ? relaxationSuggestions(job) : [],
      productMode: job.productMode ?? "BASIC", campaignName: job.campaignName, offerOverride: job.offerOverride, businessProfileId: job.businessProfileId ?? null, targetCount: (job.providerSnapshot as { funnel?: { targetCount?: number } } | null)?.funnel?.targetCount ?? null,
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
