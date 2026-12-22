import type { Business, OpportunityInsight, Prisma, SearchResult } from "@prisma/client"
import { PUBLIC_BUSINESS_DATA_LABEL } from "../public/confidential"
import { z } from "zod"
import { prisma, withTransaction } from "../db"
import { AppError } from "../errors"
import { getConfig } from "../config/adminConfig"
import { applyCreditChange } from "../credits/wallet"
import { displayPhone, maskPhone } from "../normalize/phone"
import { getCategory } from "../taxonomy/categories"
import { geoLabel } from "../taxonomy/geo"
import { getOwnedJob } from "./service"
import { trackServer } from "../analytics/ingest"

export const PROSPECT_STATUSES = ["NEW", "SAVED", "CONTACTED", "INTERESTED", "NOT_INTERESTED"] as const
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number]

export interface InsightView {
  id: string
  opportunityAngle: string
  relevanceReason: string
  suggestedService: string
  conversationAngle: string
  whatsappMessage: string
  whatsappSuggested: string
  emailSubject: string | null
  emailOpening: string | null
  emailSuggested: string | null
  evidence: { claim: string; sourceUrl: string | null; evidenceType: "OBSERVED" | "INDUSTRY_INFERENCE" }[]
  limitations: string[]
  insufficientEvidence: boolean
  isMock: boolean
  generatedAt: string
}

export function presentInsight(i: OpportunityInsight): InsightView {
  return {
    id: i.id,
    opportunityAngle: i.opportunityAngle,
    relevanceReason: i.relevanceReason,
    suggestedService: i.suggestedService,
    conversationAngle: i.conversationAngle,
    whatsappMessage: i.whatsappEdited ?? i.whatsappMessage,
    whatsappSuggested: i.whatsappMessage,
    emailSubject: i.emailSubject,
    emailOpening: i.emailEdited ?? i.emailOpening,
    emailSuggested: i.emailOpening,
    evidence: Array.isArray(i.evidence) ? (i.evidence as unknown as InsightView["evidence"]) : [],
    limitations: i.limitations,
    insufficientEvidence: i.insufficientEvidence,
    isMock: i.isMock,
    generatedAt: i.generatedAt.toISOString(),
  }
}

export const resultsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
  hasPhone: z.enum(["true", "false"]).optional(),
  hasWebsite: z.enum(["true", "false"]).optional(),
  visibility: z.enum(["PREVIEW", "UNLOCKED"]).optional(),
  q: z.string().trim().max(80).optional(),
  prospectStatus: z.enum(PROSPECT_STATUSES).optional(),
})

export type FieldState = "AVAILABLE" | "MISSING" | "HIDDEN"

/**
 * Lead validation shown to the customer: three separate scores with their
 * reasons (null on leads delivered before validation existed).
 */
export interface ResultQuality {
  tier: "PRIMARY" | "LOWER_CONFIDENCE" | null
  matchScore: number | null
  matchReasons: string[]
  activity: string | null
  activityReasons: string[]
  contactabilityScore: number | null
  contactReasons: string[]
  operatingStatus: string
  latestReviewAt: string | null
  /** Line types known from the number plan (never "WhatsApp"). */
  phoneLineTypes: string[]
  /** Facts as the source reported them (null = not provided). */
  provider: { operatingStatus: string; operatingStatusAt: string | null; rating: number | null; reviewCount: number | null }
  /** Gomexo's own checks — only the ones that actually ran (null = not run). */
  checks: {
    review: { status: string; checkedAt: string | null } | null
    website: { status: string; detail: string | null; checkedAt: string | null } | null
    phone: { checkedAt: string | null; numbers: number; formatValid: number; connectivityVerified: number } | null
  }
  /** When Gomexo last fetched the record from the source (a fetch, not a verification). */
  lastFetchedAt: string
}

type ValidationSnapshot = {
  match?: { reasons?: string[] }
  activity?: { reasons?: string[] }
  contactability?: { reasons?: string[] }
  tierReasons?: string[]
}

export function presentQuality(r: SearchResult, b: Business): ResultQuality {
  const v = (r.validation ?? {}) as ValidationSnapshot
  const checks = Array.isArray(b.phoneChecks) ? (b.phoneChecks as { syntax?: string; lineType?: string; connectivity?: string; checkedAt?: string }[]) : []
  const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null)
  return {
    tier: r.qualityTier === "PRIMARY" || r.qualityTier === "LOWER_CONFIDENCE" ? r.qualityTier : null,
    matchScore: r.matchScore ?? null,
    matchReasons: v.match?.reasons ?? [],
    activity: r.activityConfidence ?? null,
    activityReasons: [...(v.activity?.reasons ?? []), ...(v.tierReasons ?? []).filter((t) => t === "LOW_MATCH")],
    contactabilityScore: r.contactabilityScore ?? null,
    contactReasons: v.contactability?.reasons ?? [],
    operatingStatus: b.operatingStatus ?? "unknown",
    latestReviewAt: b.latestReviewAt ? b.latestReviewAt.toISOString() : null,
    phoneLineTypes: [...new Set(checks.filter((c) => c.syntax === "VALID" && c.lineType && c.lineType !== "unknown").map((c) => c.lineType!))],
    provider: { operatingStatus: b.operatingStatus ?? "unknown", operatingStatusAt: iso(b.operatingStatusAt), rating: b.sourceRating ?? null, reviewCount: b.sourceReviewCount ?? null },
    checks: {
      review: b.reviewCheckStatus ? { status: b.reviewCheckStatus, checkedAt: iso(b.reviewCheckedAt) } : null,
      website: b.websiteCheckStatus ? { status: b.websiteCheckStatus, detail: b.websiteCheckDetail ?? null, checkedAt: iso(b.websiteCheckedAt) } : null,
      phone: checks.length
        ? { checkedAt: checks.map((c) => c.checkedAt).filter(Boolean).sort().pop() ?? null, numbers: checks.length, formatValid: checks.filter((c) => c.syntax === "VALID").length, connectivityVerified: checks.filter((c) => c.connectivity === "VERIFIED").length }
        : null,
    },
    lastFetchedAt: b.lastCheckedAt.toISOString(),
  }
}

export interface ResultRow {
  resultId: string
  businessUid: string
  name: string
  category: string | null
  area: string
  address: string | null
  phones: string[]
  website: string | null
  emails: string[]
  socialLinks: string[]
  fields: { phone: FieldState; website: FieldState; email: FieldState; address: FieldState }
  visibility: "PREVIEW" | "UNLOCKED"
  source: string
  fromCache: boolean
  isDemo: boolean
  lastCheckedAt: string
  freshness: "RECENTLY_CHECKED" | "OLDER" | "EXPIRED"
  coverageScore: number
  status: string
  deliveredAt: string
  prospectStatus: ProspectStatus
  insight: InsightView | null
  quality: ResultQuality
  jobId: string
}

/**
 * Customer-facing data labels. The data engine behind a record is internal:
 * customers see only what KIND of data it is, never a vendor name or key.
 * (Admin screens use their own labels in components/admin-console.)
 */
const CUSTOMER_SOURCE_LABELS: Record<string, string> = {
  demo: "بيانات تجريبية",
  local_cache: "قاعدة جوميكسو",
  owner_import: "قاعدة جوميكسو (مرخّصة)",
  website: "الموقع الرسمي للنشاط",
}

export function sourceLabel(key: string): string {
  return CUSTOMER_SOURCE_LABELS[key] ?? PUBLIC_BUSINESS_DATA_LABEL
}

function maskUrl(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "")
    return `${host.slice(0, 2)}•••.${host.split(".").pop()}`
  } catch {
    return "•••"
  }
}

export function presentResult(r: SearchResult & { business: Business }, now = new Date(), insight: OpportunityInsight | null = null): ResultRow {
  const b = r.business
  const preview = r.visibility === "PREVIEW"
  const state = (has: boolean): FieldState => (!has ? "MISSING" : preview ? "HIDDEN" : "AVAILABLE")
  const ageDays = (now.getTime() - b.lastCheckedAt.getTime()) / 86400_000
  const expired = !!b.freshUntil && b.freshUntil < now
  return {
    resultId: r.id,
    businessUid: b.uid,
    name: b.displayName,
    category: getCategory(b.categoryKey)?.ar ?? b.rawCategories[0] ?? null,
    area: geoLabel(b),
    address: preview ? null : b.address,
    phones: b.phones.map((p) => (p.startsWith("DEMO-") ? `رقم تجريبي ${p.slice(5)}` : preview ? maskPhone(p) : displayPhone(p))),
    website: b.website ? (preview ? maskUrl(b.website) : b.website) : null,
    emails: preview ? [] : b.emails,
    socialLinks: preview ? [] : b.socialLinks,
    fields: { phone: state(b.phones.length > 0), website: state(!!b.website), email: state(b.emails.length > 0), address: state(!!b.address) },
    visibility: r.visibility,
    source: sourceLabel(b.primarySource),
    fromCache: r.fromCache,
    isDemo: b.isDemo,
    lastCheckedAt: b.lastCheckedAt.toISOString(),
    freshness: expired ? "EXPIRED" : ageDays <= 30 ? "RECENTLY_CHECKED" : "OLDER",
    coverageScore: b.coverageScore,
    status: b.status,
    deliveredAt: r.deliveredAt.toISOString(),
    prospectStatus: (r.prospectStatus as ProspectStatus | null) ?? "NEW",
    insight: insight && !preview ? presentInsight(insight) : null,
    quality: presentQuality(r, b),
    jobId: r.searchJobId,
  }
}

/** Insights for a page of results, keyed by job+business. */
async function insightsFor(rows: SearchResult[]) {
  if (!rows.length) return new Map<string, OpportunityInsight>()
  const list = await prisma.opportunityInsight.findMany({
    where: { searchJobId: { in: [...new Set(rows.map((r) => r.searchJobId))] }, businessId: { in: rows.map((r) => r.businessId) } },
  })
  return new Map(list.map((i) => [`${i.searchJobId}:${i.businessId}`, i]))
}

function statusWhere(status: ProspectStatus | undefined): Prisma.SearchResultWhereInput {
  if (!status) return {}
  return status === "NEW" ? { OR: [{ prospectStatus: { isSet: false } }, { prospectStatus: null }, { prospectStatus: "NEW" }] } : { prospectStatus: status }
}

async function presentPage(rows: (SearchResult & { business: Business })[]) {
  const insights = await insightsFor(rows)
  const now = new Date()
  return rows.map((r) => presentResult(r, now, insights.get(`${r.searchJobId}:${r.businessId}`) ?? null))
}

/** Saved/worked leads across all of the user's campaigns. */
export async function listProspects(userId: string, rawQuery: unknown) {
  const q = resultsQuerySchema.parse(rawQuery)
  const where: Prisma.SearchResultWhereInput = q.prospectStatus
    ? { userId, ...statusWhere(q.prospectStatus) }
    : { userId, prospectStatus: { in: ["SAVED", "CONTACTED", "INTERESTED", "NOT_INTERESTED"] } }
  if (q.q) where.business = { is: { displayName: { contains: q.q, mode: "insensitive" } } }
  const [total, rows] = await Promise.all([
    prisma.searchResult.count({ where }),
    prisma.searchResult.findMany({ where, include: { business: true }, orderBy: { statusUpdatedAt: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
  ])
  return { total, page: q.page, pageSize: q.pageSize, items: await presentPage(rows) }
}

export async function setProspectStatus(userId: string, resultId: string, status: ProspectStatus) {
  if (!/^[a-f0-9]{24}$/.test(resultId)) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
  const current = await prisma.searchResult.findFirst({ where: { id: resultId, userId }, select: { prospectStatus: true, searchJobId: true } })
  if (!current) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
  const moved = await prisma.searchResult.updateMany({ where: { id: resultId, userId }, data: { prospectStatus: status, statusUpdatedAt: new Date() } })
  if (moved.count !== 1) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
  // Phase 1 activation signal: recorded server-side on a real change (once per lead and status).
  const previous = current.prospectStatus ?? "NEW"
  if (previous !== status) {
    const first = (await prisma.analyticsEvent.count({ where: { name: "lead_status_changed", userId } }).catch(() => 1)) === 0
    await trackServer("lead_status_changed", {
      userId, dedupeKey: `lead_status_changed:${resultId}:${status}`,
      props: { jobId: current.searchJobId, status, label: previous, first },
    })
  }
  return { resultId, prospectStatus: status }
}

/** Save the customer edit of the suggested messages (null = restore the suggestion). */
export async function editInsightMessages(userId: string, resultId: string, input: unknown) {
  const data = z.object({
    whatsapp: z.string().trim().max(1500).nullable().optional(),
    email: z.string().trim().max(3000).nullable().optional(),
  }).parse(input)
  if (!/^[a-f0-9]{24}$/.test(resultId)) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
  const r = await prisma.searchResult.findUnique({ where: { id: resultId } })
  if (!r || r.userId !== userId) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
  const insight = await prisma.opportunityInsight.findUnique({ where: { searchJobId_businessId: { searchJobId: r.searchJobId, businessId: r.businessId } } })
  if (!insight || insight.userId !== userId) throw new AppError("NOT_FOUND", "مفيش تحليل للنتيجة دي")
  const updated = await prisma.opportunityInsight.update({
    where: { id: insight.id },
    data: {
      ...(data.whatsapp !== undefined ? { whatsappEdited: data.whatsapp || null } : {}),
      ...(data.email !== undefined ? { emailEdited: data.email || null } : {}),
    },
  })
  return presentInsight(updated)
}

export async function listJobResults(userId: string, jobId: string, rawQuery: unknown) {
  const job = await getOwnedJob(userId, jobId)
  const q = resultsQuerySchema.parse(rawQuery)
  const businessFilter: Prisma.BusinessWhereInput = { status: { not: "SUPPRESSED" } }
  if (q.hasPhone === "true") businessFilter.phones = { isEmpty: false }
  if (q.hasPhone === "false") businessFilter.phones = { isEmpty: true }
  if (q.hasWebsite === "true") businessFilter.website = { not: null }
  if (q.hasWebsite === "false") businessFilter.OR = [{ website: null }, { website: { isSet: false } }]
  if (q.q) businessFilter.displayName = { contains: q.q, mode: "insensitive" }
  const where: Prisma.SearchResultWhereInput = { searchJobId: job.id, userId, business: { is: businessFilter } }
  if (q.visibility) where.visibility = q.visibility
  Object.assign(where, statusWhere(q.prospectStatus))
  const [total, rows] = await Promise.all([
    prisma.searchResult.count({ where }),
    prisma.searchResult.findMany({ where, include: { business: true }, orderBy: { position: "asc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
  ])
  return { job, total, page: q.page, pageSize: q.pageSize, items: await presentPage(rows) }
}

/** Unlock a preview record for credits, exactly once. */
export async function unlockResult(userId: string, resultId: string) {
  if (!/^[a-f0-9]{24}$/.test(resultId)) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
  const cfg = await getConfig("search")
  return withTransaction(async (tx) => {
    const r = await tx.searchResult.findUnique({ where: { id: resultId } })
    if (!r || r.userId !== userId) throw new AppError("NOT_FOUND", "النتيجة غير موجودة")
    if (r.visibility === "UNLOCKED") return r
    const cost = r.isDemo ? 0 : cfg.unlockCostCredits
    const moved = await tx.searchResult.updateMany({
      where: { id: resultId, visibility: "PREVIEW" },
      data: { visibility: "UNLOCKED", unlockedAt: new Date(), chargedCredits: cost },
    })
    if (moved.count !== 1) return tx.searchResult.findUniqueOrThrow({ where: { id: resultId } })
    if (cost > 0) {
      await applyCreditChange(
        { userId, type: "UNLOCK", availableDelta: -cost, idempotencyKey: `unlock:${resultId}`, referenceType: "SearchResult", referenceId: resultId },
        tx,
      )
    }
    return tx.searchResult.findUniqueOrThrow({ where: { id: resultId } })
  })
}
