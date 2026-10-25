import { randomInt } from "crypto"
import { z } from "zod"
import { prisma, isUniqueViolation } from "../db"
import { AppError } from "../errors"
import { getConfig } from "../config/adminConfig"
import { writeAudit } from "../audit"
import { getCategory } from "../taxonomy/categories"
import { geoLabel } from "../taxonomy/geo"
import { displayPhone } from "../normalize/phone"

/**
 * Manual lead-quality calibration. Admins sample leads, check them by hand
 * (Google Maps link, a call, the website) and record what they found. The
 * report compares the configured rules with these judgements — it never
 * changes thresholds, and a handful of reviews is labelled as such: these are
 * observations, not a statistical calibration.
 */

export const POOLS = ["ACCEPTED", "CLOSED"] as const
export type Pool = (typeof POOLS)[number]
/** Below this many judgements a rate is reported as a small sample. */
export const MIN_SAMPLE = 30

const sampleKey = (pool: Pool, ref: string) => `${pool}:${ref}`

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const sampleQuerySchema = z.object({
  pool: z.enum(POOLS).default("ACCEPTED"),
  size: z.coerce.number().int().min(1).max(50).default(10),
  jobId: z.string().regex(/^[a-f0-9]{24}$/).optional(),
})

type Snapshot = { activity?: { reasons?: string[] }; match?: { reasons?: string[] }; contactability?: { reasons?: string[] } }

/** A random set of not-yet-judged items. Contact details are shown here only, for the manual check. */
export async function sampleLeads(raw: unknown) {
  const q = sampleQuerySchema.parse(raw)
  const reviewed = new Set((await prisma.leadQualityReview.findMany({ where: { pool: q.pool }, select: { sampleKey: true } })).map((r) => r.sampleKey))

  if (q.pool === "ACCEPTED") {
    const ids = await prisma.searchResult.findMany({
      where: { isDemo: false, activityConfidence: { not: null }, ...(q.jobId ? { searchJobId: q.jobId } : {}) },
      select: { id: true }, orderBy: { deliveredAt: "desc" }, take: 2000,
    })
    const pick = shuffle(ids.map((r) => r.id).filter((id) => !reviewed.has(sampleKey("ACCEPTED", id)))).slice(0, q.size)
    const rows = await prisma.searchResult.findMany({ where: { id: { in: pick } }, include: { business: { include: { externalIds: true } } } })
    return rows.map((r) => {
      const v = (r.validation ?? {}) as Snapshot
      return {
        pool: "ACCEPTED" as const, sampleKey: sampleKey("ACCEPTED", r.id), searchResultId: r.id, searchJobId: r.searchJobId, ...businessView(r.business),
        predicted: { activityConfidence: r.activityConfidence, matchScore: r.matchScore, contactabilityScore: r.contactabilityScore, qualityTier: r.qualityTier },
        reasons: { activity: v.activity?.reasons ?? [], match: v.match?.reasons ?? [], contactability: v.contactability?.reasons ?? [] },
      }
    })
  }

  const ids = await prisma.business.findMany({ where: { isDemo: false, activityConfidence: "confirmed_closed" }, select: { id: true }, orderBy: { validatedAt: "desc" }, take: 2000 })
  const pick = shuffle(ids.map((b) => b.id).filter((id) => !reviewed.has(sampleKey("CLOSED", id)))).slice(0, q.size)
  const rows = await prisma.business.findMany({ where: { id: { in: pick } }, include: { externalIds: true } })
  return rows.map((b) => ({
    pool: "CLOSED" as const, sampleKey: sampleKey("CLOSED", b.id), searchResultId: null, searchJobId: null, ...businessView(b),
    predicted: { activityConfidence: b.activityConfidence, matchScore: null, contactabilityScore: b.contactabilityScore, qualityTier: null },
    reasons: { activity: ((b.validationEvidence ?? {}) as { activity?: { reasons?: string[] } }).activity?.reasons ?? [], match: [], contactability: [] },
  }))
}

function businessView(b: {
  id: string; displayName: string; categoryKey: string | null; rawCategories: string[]; governorateKey: string | null; cityKey: string | null; districtKey: string | null
  phones: string[]; website: string | null; primarySource: string; operatingStatus: string | null; operatingStatusAt: Date | null
  sourceRating: number | null; sourceReviewCount: number | null; latestReviewAt: Date | null; reviewCheckStatus: string | null; lastCheckedAt: Date
  externalIds: { source: string; externalId: string }[]
}) {
  const placeId = b.externalIds.find((e) => e.source === "outscraper")?.externalId ?? null
  return {
    businessId: b.id,
    name: b.displayName,
    category: getCategory(b.categoryKey)?.ar ?? b.rawCategories[0] ?? null,
    area: geoLabel(b),
    phones: b.phones.map(displayPhone),
    website: b.website,
    // Lets the reviewer open the exact listing to check it by hand.
    mapsUrl: placeId && /^[A-Za-z0-9_:-]+$/.test(placeId) ? `https://www.google.com/maps/place/?q=place_id:${placeId}` : null,
    source: b.primarySource,
    provider: { operatingStatus: b.operatingStatus ?? "unknown", operatingStatusAt: b.operatingStatusAt, rating: b.sourceRating, reviewCount: b.sourceReviewCount },
    checks: { latestReviewAt: b.latestReviewAt, reviewCheckStatus: b.reviewCheckStatus },
    lastFetchedAt: b.lastCheckedAt,
  }
}

export const reviewInputSchema = z
  .object({
    pool: z.enum(POOLS),
    businessId: z.string().regex(/^[a-f0-9]{24}$/),
    searchResultId: z.string().regex(/^[a-f0-9]{24}$/).nullable().optional(),
    operating: z.enum(["operating", "closed", "unknown"]),
    relevant: z.boolean().nullable().optional(),
    duplicate: z.boolean().nullable().optional(),
    contact: z.enum(["usable", "unusable", "not_checked"]),
    reason: z.string().trim().min(3).max(500),
  })
  .strict()
  .refine((v) => v.pool !== "ACCEPTED" || !!v.searchResultId, { message: "searchResultId required for accepted leads", path: ["searchResultId"] })

/** Record one judgement; the prediction is read from the database, never from the client. */
export async function recordQualityReview(actor: { id: string; role: string }, raw: unknown) {
  const v = reviewInputSchema.parse(raw)
  let predicted: Record<string, unknown>
  let searchJobId: string | null = null
  if (v.pool === "ACCEPTED") {
    const r = await prisma.searchResult.findUnique({ where: { id: v.searchResultId! }, include: { business: { select: { operatingStatus: true } } } })
    if (!r || r.businessId !== v.businessId) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
    searchJobId = r.searchJobId
    predicted = { activityConfidence: r.activityConfidence, matchScore: r.matchScore, contactabilityScore: r.contactabilityScore, qualityTier: r.qualityTier, operatingStatus: r.business.operatingStatus }
  } else {
    const b = await prisma.business.findUnique({ where: { id: v.businessId } })
    if (!b || b.activityConfidence !== "confirmed_closed") throw new AppError("NOT_FOUND", "الشركة مش في عيّنة المقفول")
    predicted = { activityConfidence: b.activityConfidence, matchScore: null, contactabilityScore: b.contactabilityScore, qualityTier: null, operatingStatus: b.operatingStatus }
  }
  try {
    const row = await prisma.leadQualityReview.create({
      data: {
        sampleKey: sampleKey(v.pool, v.searchResultId ?? v.businessId), pool: v.pool, businessId: v.businessId, searchJobId,
        searchResultId: v.searchResultId ?? null, reviewerId: actor.id, operating: v.operating, relevant: v.relevant ?? null,
        duplicate: v.duplicate ?? null, contact: v.contact, reason: v.reason, predicted: predicted as object,
      },
    })
    await writeAudit({ entity: "LeadQualityReview", entityId: row.id, action: "QUALITY_REVIEW_RECORDED", actorId: actor.id, actorRole: actor.role, meta: { pool: v.pool, operating: v.operating } })
    return row
  } catch (e) {
    if (isUniqueViolation(e)) throw new AppError("CONFLICT", "العيّنة دي اتراجعت قبل كده")
    throw e
  }
}

// ───────────────────────── report ─────────────────────────

export interface Rate {
  /** Items with a usable judgement for this rate. */
  n: number
  hits: number
  rate: number | null
  /** 95% Wilson interval — shows how little a small sample says. */
  ci95: [number, number] | null
  smallSample: boolean
}

export function wilson(hits: number, n: number): [number, number] | null {
  if (n <= 0) return null
  const z = 1.96
  const p = hits / n
  const d = 1 + (z * z) / n
  const c = (p + (z * z) / (2 * n)) / d
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d
  const r = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000
  return [r(c - h), r(c + h)]
}

export function rate(hits: number, n: number): Rate {
  return { n, hits, rate: n > 0 ? Math.round((hits / n) * 1000) / 1000 : null, ci95: wilson(hits, n), smallSample: n < MIN_SAMPLE }
}

type Judged = { pool: string; operating: string; relevant: boolean | null; duplicate: boolean | null; contact: string; predicted: unknown }

export function summarizeReviews(reviews: Judged[], thresholds: { lowMatchThreshold: number; minContactabilityScore: number }) {
  const acc = reviews.filter((r) => r.pool === "ACCEPTED")
  const closed = reviews.filter((r) => r.pool === "CLOSED")
  const p = (r: Judged) => (r.predicted ?? {}) as { activityConfidence?: string | null; matchScore?: number | null; contactabilityScore?: number | null }
  const known = (r: Judged) => r.operating !== "unknown"
  const usableKnown = (xs: Judged[]) => xs.filter((r) => r.contact !== "not_checked")

  const byActivity: Record<string, Rate> = {}
  for (const state of ["high_confidence", "medium_confidence", "uncertain", "needs_review"]) {
    const xs = acc.filter((r) => p(r).activityConfidence === state && known(r))
    byActivity[state] = rate(xs.filter((r) => r.operating === "operating").length, xs.length)
  }
  const relevantKnown = acc.filter((r) => r.relevant !== null && p(r).matchScore != null)
  const above = relevantKnown.filter((r) => p(r).matchScore! >= thresholds.lowMatchThreshold)
  const below = relevantKnown.filter((r) => p(r).matchScore! < thresholds.lowMatchThreshold)
  const contactKnown = usableKnown(acc).filter((r) => p(r).contactabilityScore != null)
  const cut = Math.max(1, thresholds.minContactabilityScore)
  return {
    falseClosure: rate(closed.filter((r) => known(r) && r.operating === "operating").length, closed.filter(known).length),
    irrelevant: rate(acc.filter((r) => r.relevant === false).length, acc.filter((r) => r.relevant !== null).length),
    duplicate: rate(acc.filter((r) => r.duplicate === true).length, acc.filter((r) => r.duplicate !== null).length),
    usableContact: rate(usableKnown(acc).filter((r) => r.contact === "usable").length, usableKnown(acc).length),
    acceptedStillOperating: rate(acc.filter((r) => r.operating === "operating").length, acc.filter(known).length),
    byActivity,
    match: {
      threshold: thresholds.lowMatchThreshold,
      relevantAtOrAbove: rate(above.filter((r) => r.relevant).length, above.length),
      relevantBelow: rate(below.filter((r) => r.relevant).length, below.length),
    },
    contactability: {
      threshold: thresholds.minContactabilityScore,
      usableAtOrAbove: rate(contactKnown.filter((r) => p(r).contactabilityScore! >= cut && r.contact === "usable").length, contactKnown.filter((r) => p(r).contactabilityScore! >= cut).length),
      usableBelow: rate(contactKnown.filter((r) => p(r).contactabilityScore! < cut && r.contact === "usable").length, contactKnown.filter((r) => p(r).contactabilityScore! < cut).length),
    },
  }
}

export async function calibrationReport(raw: unknown) {
  const { days } = z.object({ days: z.coerce.number().int().min(1).max(365).default(90) }).parse(raw ?? {})
  const since = new Date(Date.now() - days * 86400_000)
  const cfg = await getConfig("search")
  const [reviews, jobs] = await Promise.all([
    prisma.leadQualityReview.findMany({ where: { createdAt: { gte: since } }, select: { pool: true, operating: true, relevant: true, duplicate: true, contact: true, predicted: true } }),
    prisma.searchJob.findMany({ where: { isDemo: false, createdAt: { gte: since }, status: { in: ["COMPLETED", "PARTIAL", "FAILED"] } }, select: { rawCount: true, duplicateCount: true, fulfilledCount: true, costActualEgp: true } }),
  ])
  const processed = jobs.reduce((n, j) => n + j.rawCount, 0)
  const accepted = jobs.reduce((n, j) => n + j.fulfilledCount, 0)
  const costEgp = Math.round(jobs.reduce((n, j) => n + j.costActualEgp, 0) * 100) / 100
  return {
    days,
    reviewed: { total: reviews.length, accepted: reviews.filter((r) => r.pool === "ACCEPTED").length, closed: reviews.filter((r) => r.pool === "CLOSED").length },
    judged: summarizeReviews(reviews, cfg),
    pipeline: {
      campaigns: jobs.length,
      processed,
      duplicateRate: rate(jobs.reduce((n, j) => n + j.duplicateCount, 0), processed),
      accepted,
      // Recorded cost is our formula estimate unless the vendor reports it.
      costEgpEstimate: costEgp,
      acceptedPer100EgpEstimate: costEgp > 0 ? Math.round((accepted / costEgp) * 100 * 10) / 10 : null,
    },
    thresholds: {
      statusMaxAgeDays: cfg.statusMaxAgeDays, reviewRecentDays: cfg.reviewRecentDays, lowMatchThreshold: cfg.lowMatchThreshold,
      minMatchScore: cfg.minMatchScore, minContactabilityScore: cfg.minContactabilityScore,
    },
    minSample: MIN_SAMPLE,
    /** Never auto-applied; these rules are not statistically calibrated. */
    calibrated: false as const,
  }
}
