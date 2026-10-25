import { prisma } from "../db"
import { AppError } from "../errors"
import { REVIEWS_COST_NOTE } from "../providers/adapters/outscraperReviews"

/**
 * Admin quality report per campaign (SearchJob) and per batch (one source
 * page / one review request). Aggregates only: counts and percentages — no
 * names, phones, emails or addresses ever leave this module.
 */

export interface Share {
  count: number
  /** 0–100, one decimal; null when there is nothing to divide by. */
  pct: number | null
}

const share = (count: number, total: number): Share => ({ count, pct: total > 0 ? Math.round((count / total) * 1000) / 10 : null })
const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0)
const tally = (xs: (string | null | undefined)[]) => xs.reduce<Record<string, number>>((m, k) => ((m[k ?? "unscored"] = (m[k ?? "unscored"] ?? 0) + 1), m), {})

interface RunMetrics {
  raw?: number
  sourceRecords?: number
  normalized?: number
  filteredOut?: number
  exclusions?: Record<string, number>
  rejections?: Record<string, number>
  reviewChecks?: Record<string, number>
  websiteChecks?: Record<string, number>
  lowerConfidence?: number
}

export type CostBasis = "vendor-reported" | "estimate" | "mixed" | "none"

export async function jobQualityReport(jobId: string) {
  if (!/^[a-f0-9]{24}$/.test(jobId)) throw new AppError("NOT_FOUND", "البحث غير موجود")
  const job = await prisma.searchJob.findUnique({ where: { id: jobId } })
  if (!job) throw new AppError("NOT_FOUND", "البحث غير موجود")
  const m = (job.providerMetrics ?? {}) as RunMetrics

  const [costs, results, mergePending] = await Promise.all([
    prisma.providerCostEvent.findMany({ where: { searchJobId: job.id, kind: "USAGE" }, orderBy: { createdAt: "asc" } }),
    prisma.searchResult.findMany({
      where: { searchJobId: job.id },
      select: {
        activityConfidence: true, qualityTier: true,
        business: { select: { phones: true, website: true, emails: true, sourceRating: true, sourceReviewCount: true, operatingStatus: true, phoneChecks: true } },
      },
    }),
    prisma.businessMergeCandidate.count({ where: { searchJobId: job.id, status: "PENDING" } }),
  ])

  const discovery = costs.filter((c) => c.note !== REVIEWS_COST_NOTE)
  const reviews = costs.filter((c) => c.note === REVIEWS_COST_NOTE)
  const accepted = results.length
  const b = results.map((r) => r.business)

  // Phone checks are number-plan checks only (connectivity is never verified).
  const phoneChecks = b.flatMap((x) => (Array.isArray(x.phoneChecks) ? (x.phoneChecks as { syntax?: string; lineType?: string; connectivity?: string }[]) : []))

  const costEgp = Math.round(sum(costs, (c) => c.costEgp) * 100) / 100
  // Zero-cost events (cache hits, free calls) say nothing about how costs were measured.
  const priced = costs.filter((c) => c.costEgp > 0)
  const reported = priced.filter((c) => c.note === "vendor-reported").length
  const costBasis: CostBasis = priced.length === 0 ? "none" : reported === priced.length ? "vendor-reported" : reported === 0 ? "estimate" : "mixed"

  return {
    job: {
      id: job.id, status: job.status, mode: job.mode, isDemo: job.isDemo, requestedCount: job.requestedCount, fulfilledCount: job.fulfilledCount,
      errorCode: job.errorCode, createdAt: job.createdAt, finishedAt: job.finishedAt, scored: results.some((r) => !!r.activityConfidence),
    },
    pipeline: {
      /** Places Outscraper returned (items), and what was billed (an empty page bills one place). */
      sourceRecords: m.sourceRecords ?? null,
      billedPlaces: sum(discovery, (c) => c.rawCount),
      normalized: m.normalized ?? null,
      processed: m.raw ?? job.rawCount,
      duplicatesRemoved: job.duplicateCount,
      rejected: job.rejectedCount,
      cacheHits: job.cacheHits,
    },
    excludedByReason: { ...(m.rejections ?? {}), ...(m.exclusions ?? {}) },
    accepted: {
      total: accepted,
      byConfidence: tally(results.map((r) => r.activityConfidence)),
      byTier: tally(results.map((r) => r.qualityTier)),
    },
    availability: {
      phone: share(b.filter((x) => x.phones.length > 0).length, accepted),
      website: share(b.filter((x) => !!x.website).length, accepted),
      email: share(b.filter((x) => x.emails.length > 0).length, accepted),
      rating: share(b.filter((x) => x.sourceRating != null).length, accepted),
      reviewCount: share(b.filter((x) => x.sourceReviewCount != null).length, accepted),
      businessStatus: share(b.filter((x) => !!x.operatingStatus && x.operatingStatus !== "unknown").length, accepted),
    },
    reviewEnrichment: {
      batches: reviews.length,
      requests: sum(reviews, (c) => c.requestCount),
      failedBatches: reviews.filter((c) => c.errorCount > 0).length,
      placesChecked: sum(reviews, (c) => c.detailCalls),
      outcomes: m.reviewChecks ?? {},
      billedReviewsEstimate: sum(reviews, (c) => c.enrichmentCalls),
      costEgp: Math.round(sum(reviews, (c) => c.costEgp) * 100) / 100,
      costBasis: "estimate" as const,
    },
    websiteChecks: m.websiteChecks ?? {},
    phoneChecks: {
      numbers: phoneChecks.length,
      numberPlanValid: phoneChecks.filter((p) => p.syntax === "VALID").length,
      invalid: phoneChecks.filter((p) => p.syntax === "INVALID").length,
      lineTypes: tally(phoneChecks.filter((p) => p.syntax === "VALID").map((p) => p.lineType ?? "unknown")),
      connectivityVerified: phoneChecks.filter((p) => p.connectivity === "VERIFIED").length,
    },
    manualReview: {
      acceptedNeedsReview: results.filter((r) => r.activityConfidence === "needs_review").length,
      probableDuplicatesPending: mergePending,
    },
    cost: {
      totalEgp: costEgp,
      basis: costBasis,
      // Only from actual (vendor-reported) cost — never from our own formula estimate.
      perAcceptedLeadEgp: costBasis === "vendor-reported" && accepted > 0 ? Math.round((costEgp / accepted) * 100) / 100 : null,
    },
    batches: costs.map((c, i) => ({
      n: i + 1,
      kind: c.note === REVIEWS_COST_NOTE ? ("reviews" as const) : ("search" as const),
      provider: c.providerKey,
      at: c.createdAt,
      requests: c.requestCount,
      sourceRecords: c.rawCount,
      accepted: c.uniqueQualifiedCount,
      duplicates: c.duplicateCount,
      rejected: c.unusableCount,
      placesChecked: c.detailCalls,
      reviewsBilledEstimate: c.enrichmentCalls,
      errors: c.errorCount,
      costEgp: c.costEgp,
      costBasis: c.costEgp <= 0 ? "none" : c.note === "vendor-reported" ? "vendor-reported" : "estimate",
    })),
  }
}

export type JobQualityReport = Awaited<ReturnType<typeof jobQualityReport>>

/** Recent campaigns with their headline quality numbers (from stored run metrics only). */
export async function qualityOverview(limit = 30) {
  const jobs = await prisma.searchJob.findMany({
    where: { status: { in: ["COMPLETED", "PARTIAL", "FAILED"] } },
    orderBy: { createdAt: "desc" },
    take: Math.min(100, Math.max(1, limit)),
    select: { id: true, status: true, mode: true, isDemo: true, requestedCount: true, fulfilledCount: true, duplicateCount: true, rejectedCount: true, providerMetrics: true, createdAt: true, filters: true },
  })
  return jobs.map((j) => {
    const m = (j.providerMetrics ?? {}) as RunMetrics
    const q = j.filters as { categoryKey?: string | null; keywords?: string | null; governorateKey?: string } | null
    return {
      id: j.id, status: j.status, mode: j.mode, isDemo: j.isDemo, createdAt: j.createdAt,
      target: { categoryKey: q?.categoryKey ?? null, keywords: q?.keywords ?? null, governorateKey: q?.governorateKey ?? null },
      requested: j.requestedCount, accepted: j.fulfilledCount, duplicates: j.duplicateCount, rejected: j.rejectedCount,
      sourceRecords: m.sourceRecords ?? null, lowerConfidence: m.lowerConfidence ?? 0,
      excluded: sum(Object.values({ ...(m.rejections ?? {}), ...(m.exclusions ?? {}) }), (n) => n),
    }
  })
}
