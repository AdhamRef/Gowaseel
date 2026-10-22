import type { Prisma, SearchJob } from "@prisma/client"
import { prisma, withTransaction, isUniqueViolation, type Tx } from "../db"
import { AppError } from "../errors"
import { getConfig } from "../config/adminConfig"
import { ensureWallet, reserveCredits, captureCredits, releaseCredits } from "../credits/wallet"
import { buildProviderSnapshot, type ProviderSnapshot } from "../providers/routing"
import { enqueueSearchJob } from "../queue"
import { canonicalizeQuery, queryHash, searchRequestSchema, type CanonicalQuery, type SearchRequest } from "./query"
import { assertTransition, isTerminal } from "./state"
import { notifyUser } from "../notify"
import { logger } from "../logger"
import { aiAvailability } from "../ai/engine"
import { trackServer } from "../analytics/ingest"

export interface JobSnapshot extends ProviderSnapshot {
  pricing: { creditsPerRecord: number; charging: boolean }
}

function startOfUtcDay() {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

export interface SearchEstimate {
  query: CanonicalQuery
  mode: "PAID" | "PREVIEW"
  requestedCount: number
  creditsPerRecord: number
  maxCredits: number
  availableCredits: number
  trialRemaining: number
  canAfford: boolean
  isDemo: boolean
  providerAvailable: boolean
  providerMessage: string | null
  hiddenFieldsInPreview: string[]
  notes: string[]
}

/** Credit quote shown BEFORE the user confirms. Max charge = reserved amount. */
export async function estimateSearch(userId: string, input: unknown): Promise<SearchEstimate> {
  const req = searchRequestSchema.parse(input)
  const cfg = await getConfig("search")
  const query = canonicalizeQuery(req)
  const wallet = await ensureWallet(userId)
  const requestedCount = Math.min(req.requestedCount, cfg.maxRequestedPerJob)
  let isDemo = false
  let providerAvailable = true
  let providerMessage: string | null = null
  let charging = true
  try {
    const snap = await buildProviderSnapshot(query)
    isDemo = snap.isDemo
    charging = !snap.isDemo || snap.demoChargesCredits
  } catch (e) {
    providerAvailable = false
    providerMessage = e instanceof AppError ? e.message : "مصدر البيانات غير متاح"
  }
  const trialRemaining = Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed)
  const maxCredits = req.mode === "PREVIEW" || !charging ? 0 : requestedCount * cfg.creditsPerRecord
  const notes = [
    "بتدفع بس على النشاطات المؤهلة اللي اتسلمت فعلًا — المكرر وغير المكتمل مش بيتحسب.",
    "الرقم ده الحد الأقصى. لو لقينا عدد أقل، الكريدت الباقي بيرجع لرصيدك.",
    "مش كل نتيجة فيها موقع أو إيميل — الحقول اللي مش موجودة هتبان «غير متاح».",
  ]
  if (isDemo) notes.unshift("وضع تجريبي: النتائج بيانات وهمية للتجربة فقط ومش حقيقية.")
  if (req.mode === "PREVIEW") notes.unshift("معاينة مجانية: بعض الحقول هتكون مخفية جزئيًا لحد ما تفتحها بكريدت.")
  return {
    query,
    mode: req.mode,
    requestedCount: req.mode === "PREVIEW" ? Math.min(requestedCount, trialRemaining) : requestedCount,
    creditsPerRecord: cfg.creditsPerRecord,
    maxCredits,
    availableCredits: wallet.availableCredits,
    trialRemaining,
    canAfford: req.mode === "PREVIEW" ? trialRemaining > 0 : wallet.availableCredits >= maxCredits,
    isDemo,
    providerAvailable,
    providerMessage,
    hiddenFieldsInPreview: ["phone", "website", "email"],
    notes,
  }
}

/**
 * Create a job idempotently and reserve the maximum charge atomically.
 * The same (user, idempotencyKey) always returns the same job and never
 * reserves twice.
 */
/**
 * Phase 1 campaign options. AI_PROSPECTING reserves one AI-insight unit per
 * requested lead (and the chosen deep-research units) in the same transaction
 * as the lead credits, so package limits are enforced server-side.
 */
export interface CampaignOptions {
  productMode: "BASIC" | "AI_PROSPECTING"
  businessProfileId?: string | null
  campaignName?: string | null
  offerOverride?: string | null
  deepResearchCount?: number
}

export async function createSearchJob(userId: string, input: SearchRequest | unknown, clientKey: string, campaign?: CampaignOptions): Promise<SearchJob> {
  const req = searchRequestSchema.parse(input)
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(clientKey)) throw new AppError("VALIDATION_FAILED", "Idempotency-Key غير صالح")
  const idempotencyKey = `${userId}:${clientKey}`
  const existing = await prisma.searchJob.findUnique({ where: { idempotencyKey } })
  if (existing) return existing

  const cfg = await getConfig("search")
  const query = canonicalizeQuery(req)
  if (req.requestedCount > cfg.maxRequestedPerJob) {
    throw new AppError("VALIDATION_FAILED", `أقصى عدد في البحث الواحد ${cfg.maxRequestedPerJob}`)
  }
  const [active, today] = await Promise.all([
    prisma.searchJob.count({ where: { userId, status: { in: ["QUEUED", "RUNNING"] } } }),
    prisma.searchJob.count({ where: { userId, createdAt: { gte: startOfUtcDay() } } }),
  ])
  if (active >= cfg.maxActiveJobsPerUser) throw new AppError("RATE_LIMITED", "عندك عمليات بحث شغالة. استنى لما تخلص.")
  if (today >= cfg.maxJobsPerUserPerDay) throw new AppError("RATE_LIMITED", "وصلت للحد اليومي لعمليات البحث.")

  const snapshot = await buildProviderSnapshot(query)
  const charging = req.mode === "PAID" && (!snapshot.isDemo || snapshot.demoChargesCredits)
  const jobSnapshot: JobSnapshot = { ...snapshot, pricing: { creditsPerRecord: cfg.creditsPerRecord, charging } }
  const requestedCount = req.requestedCount
  const cost = charging ? requestedCount * cfg.creditsPerRecord : 0
  const ai = campaign?.productMode === "AI_PROSPECTING" ? await planAiUnits(userId, campaign, requestedCount, snapshot.isDemo, charging) : null

  try {
    const job = await withTransaction(async (tx) => {
      if (req.mode === "PREVIEW") {
        await ensureWallet(userId, tx)
        const ok = await tx.wallet.updateMany({
          where: { userId, trialPreviewsUsed: { lte: cfg.trialPreviewLimit - requestedCount } },
          data: { trialPreviewsUsed: { increment: requestedCount } },
        })
        if (ok.count !== 1) throw new AppError("TRIAL_EXHAUSTED", "خلصت المعاينات المجانية أو العدد أكبر من المتبقي.")
      }
      const created = await tx.searchJob.create({
        data: {
          userId,
          intent: query.intent,
          mode: req.mode,
          filters: query as unknown as Prisma.InputJsonValue,
          queryHash: queryHash(query),
          requestedCount,
          estimatedCost: cost,
          reservedCredits: cost,
          status: "QUEUED",
          idempotencyKey,
          isDemo: snapshot.isDemo,
          providerSnapshot: jobSnapshot as unknown as Prisma.InputJsonValue,
          ...(campaign ? { productMode: campaign.productMode, campaignName: campaign.campaignName?.trim() || null } : {}),
          ...(ai
            ? {
                businessProfileId: ai.businessProfileId, offerOverride: campaign?.offerOverride?.trim() || null,
                aiStatus: "PENDING", aiRequested: requestedCount, aiReserved: ai.aiReserve,
                researchRequested: ai.researchCount, researchReserved: ai.researchReserve, aiCostEgp: 0,
              }
            : {}),
        },
      })
      if (cost > 0) await reserveCredits({ userId, amount: cost, jobId: created.id }, tx)
      if (ai?.aiReserve) await reserveCredits({ userId, unit: "AI_INSIGHT", amount: ai.aiReserve, jobId: created.id }, tx)
      if (ai?.researchReserve) await reserveCredits({ userId, unit: "DEEP_RESEARCH", amount: ai.researchReserve, jobId: created.id }, tx)
      await tx.searchJobEvent.create({
        data: { jobId: created.id, type: "CREATED", message: "تم إنشاء البحث وحجز الكريدت", data: { reserved: cost, providers: snapshot.chain.map((c) => c.key) } },
      })
      return created
    })
    await enqueueSearchJob(job.id).catch((e) => logger.warn({ err: e, jobId: job.id }, "enqueue failed; poller will pick it up"))
    return job
  } catch (e) {
    if (isUniqueViolation(e)) {
      const again = await prisma.searchJob.findUnique({ where: { idempotencyKey } })
      if (again) return again
    }
    throw e
  }
}

export async function getOwnedJob(userId: string, jobId: string) {
  if (!/^[a-f0-9]{24}$/.test(jobId)) throw new AppError("NOT_FOUND", "البحث غير موجود")
  const job = await prisma.searchJob.findUnique({ where: { id: jobId } })
  if (!job || job.userId !== userId) throw new AppError("NOT_FOUND", "البحث غير موجود")
  return job
}

/**
 * Terminal transition + money settlement, exactly once. Charge = sum of
 * chargedCredits on delivered results (never more than reserved); the rest
 * of the reservation is released. Preview jobs return unused trial slots.
 */
export async function finalizeJob(
  jobId: string,
  target: "COMPLETED" | "PARTIAL" | "FAILED" | "CANCELLED",
  info: { errorCode?: string | null; errorMessage?: string | null; metrics?: Record<string, unknown> } = {},
) {
  const result = await withTransaction(async (tx: Tx) => {
    const job = await tx.searchJob.findUniqueOrThrow({ where: { id: jobId } })
    if (isTerminal(job.status)) return { job, settled: false }
    assertTransition(job.status, target)
    const agg = await tx.searchResult.aggregate({ where: { searchJobId: jobId }, _sum: { chargedCredits: true }, _count: true })
    const delivered = agg._count
    const charge = Math.min(agg._sum.chargedCredits ?? 0, job.reservedCredits)
    const release = job.reservedCredits - charge

    const moved = await tx.searchJob.updateMany({
      where: { id: jobId, status: job.status },
      data: {
        status: target,
        fulfilledCount: delivered,
        actualCharged: charge,
        releasedCredits: release,
        progress: 100,
        finishedAt: new Date(),
        errorCode: info.errorCode ?? null,
        errorMessage: info.errorMessage ?? null,
        lockedBy: null,
        lockedUntil: null,
        ...(info.metrics ? { providerMetrics: info.metrics as Prisma.InputJsonValue } : {}),
      },
    })
    if (moved.count !== 1) return { job, settled: false }
    if (charge > 0) await captureCredits({ userId: job.userId, amount: charge, jobId }, tx)
    if (release > 0) await releaseCredits({ userId: job.userId, amount: release, jobId }, tx)
    if (job.mode === "PREVIEW" && delivered < job.requestedCount) {
      await tx.wallet.updateMany({
        where: { userId: job.userId, trialPreviewsUsed: { gte: job.requestedCount - delivered } },
        data: { trialPreviewsUsed: { decrement: job.requestedCount - delivered } },
      })
    }
    await tx.searchJobEvent.create({
      data: { jobId, type: target, message: `انتهى البحث: ${delivered} نتيجة، اتخصم ${charge} كريدت ورجع ${release}`, data: { delivered, charge, release, errorCode: info.errorCode ?? null } },
    })
    const updated = await tx.searchJob.findUniqueOrThrow({ where: { id: jobId } })
    return { job: updated, settled: true }
  })
  if (result.settled) {
    const j = result.job
    // Funnel: first successful PAID campaign (exactly once per user, real data only).
    if ((j.status === "COMPLETED" || j.status === "PARTIAL") && j.mode === "PAID" && !j.isDemo && j.fulfilledCount > 0) {
      await trackServer("first_campaign_completed", { userId: j.userId, dedupeKey: `first_campaign_completed:${j.userId}`, props: { jobId: j.id, delivered: j.fulfilledCount } })
    }
    // Notification copy only (settlement above is unchanged).
    const title = j.status === "FAILED" ? "الحملة وقفت" : j.status === "CANCELLED" ? "الحملة اتلغت" : j.mode === "PREVIEW" ? "المعاينة المجانية جاهزة" : "حملتك جاهزة"
    await notifyUser({
      userId: j.userId,
      type: `SEARCH_${j.status}`,
      title,
      body: `اتسلمتلك ${j.fulfilledCount} شركة من ${j.requestedCount}.${j.mode === "PAID" ? ` اتخصم ${j.actualCharged} كريدت${j.releasedCredits ? ` ورجعلك ${j.releasedCredits}` : ""}.` : ""}${j.fulfilledCount > 0 ? " افتحها وابدأ التواصل." : ""}`,
      link: `/dashboard/results/${j.id}`,
    }).catch((e) => logger.warn({ err: e }, "notify failed"))
  }
  return result.job
}

export async function cancelSearchJob(userId: string, jobId: string) {
  const job = await getOwnedJob(userId, jobId)
  if (isTerminal(job.status)) throw new AppError("INVALID_TRANSITION", "البحث خلص خلاص")
  if (job.status === "QUEUED") {
    return finalizeJob(jobId, "CANCELLED", { errorCode: "CANCELLED_BY_USER" })
  }
  await prisma.searchJob.update({ where: { id: jobId }, data: { cancelRequested: true } })
  await prisma.searchJobEvent.create({ data: { jobId, type: "CANCEL_REQUESTED", message: "طلب إلغاء — هيتوقف بعد الدفعة الحالية" } })
  return prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
}

/** Validate an AI campaign and compute the units to reserve. */
async function planAiUnits(userId: string, campaign: CampaignOptions, requestedCount: number, isDemo: boolean, charging: boolean) {
  const aiCfg = await getConfig("ai")
  if (!isDemo || !aiCfg.mockForDemo) {
    const avail = await aiAvailability(aiCfg)
    if (!avail.available) throw new AppError("AI_UNAVAILABLE", `${avail.reason} تقدر تكمّل بوضع «بيانات فقط».`)
  }
  if (requestedCount > aiCfg.maxLeadsPerCampaign) {
    throw new AppError("VALIDATION_FAILED", `أقصى عدد في حملة الذكاء الاصطناعي ${aiCfg.maxLeadsPerCampaign}`)
  }
  const profileId = campaign.businessProfileId
  if (!profileId || !/^[a-f0-9]{24}$/.test(profileId)) throw new AppError("VALIDATION_FAILED", "اختار ملف شركتك الأول")
  const profile = await prisma.businessProfile.findUnique({ where: { id: profileId } })
  if (!profile || profile.userId !== userId || profile.archivedAt) throw new AppError("NOT_FOUND", "ملف الشركة غير موجود")
  const researchCount = aiCfg.deepResearchEnabled ? Math.max(0, Math.min(campaign.deepResearchCount ?? 0, aiCfg.maxDeepResearchPerCampaign, requestedCount)) : 0
  // Demo/free campaigns don't consume allowances (same rule as lead credits).
  return {
    businessProfileId: profile.id,
    researchCount,
    aiReserve: charging ? requestedCount : 0,
    researchReserve: charging ? researchCount : 0,
  }
}

/** Re-run a failed/partial job's filters as a NEW job (new reservation). */
export async function retrySearchJob(userId: string, jobId: string, clientKey: string) {
  const job = await getOwnedJob(userId, jobId)
  if (!["FAILED", "PARTIAL", "CANCELLED"].includes(job.status)) throw new AppError("INVALID_TRANSITION", "مينفعش تعيد البحث ده دلوقتي")
  const f = job.filters as unknown as CanonicalQuery
  const remaining = Math.max(1, job.requestedCount - job.fulfilledCount)
  return createSearchJob(
    userId,
    {
      intent: f.intent, mode: job.mode, categoryKey: f.categoryKey, keywords: f.keywords, governorateKey: f.governorateKey,
      cityKey: f.cityKey, districtKey: f.districtKey, requestedCount: remaining, requirePhone: f.requirePhone, requireWebsite: f.requireWebsite,
    },
    clientKey,
    job.productMode === "AI_PROSPECTING"
      ? { productMode: "AI_PROSPECTING", businessProfileId: job.businessProfileId, campaignName: job.campaignName, offerOverride: job.offerOverride, deepResearchCount: job.researchRequested ?? 0 }
      : undefined,
  )
}
