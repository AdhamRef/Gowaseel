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
import { assertTrialAllowed, recordTrialClaim } from "./trial"
import { getAdapter } from "../providers/registry"
import type { FilterKey, FilterSupport } from "../providers/types"
import { hasLocalPostFilter, unsupportedFilters } from "../discovery/filters"
import type { SearchConfig } from "../config/defaults"

export interface JobSnapshot extends ProviderSnapshot {
  pricing: { creditsPerRecord: number; charging: boolean }
  /** Funnel context: the campaign size the visitor asked for (a free preview delivers fewer). */
  funnel?: { targetCount: number }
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
  /** How the active source honours each lead filter (SERVER / LOCAL / UNSUPPORTED). */
  filterSupport: Partial<Record<FilterKey, FilterSupport>>
  /** Filters in this request the source can't honour (the job would be refused). */
  unsupportedFilters: FilterKey[]
  /** Optional research-depth checks: availability and usage limits (no invented prices). */
  enrichment: {
    reviewRecency: { available: boolean; maxChecksPerCampaign: number; reviewsPerPlace: number; extraCredits: 0 }
    websiteCheck: { available: boolean; extraCredits: 0 }
  }
  notes: string[]
}

/** The non-cache provider a snapshot will call (the single primary). */
function primaryOf(snap: ProviderSnapshot) {
  return snap.chain.find((c) => c.adapterKey !== "local_cache") ?? null
}

/**
 * How each filter / research-depth option is honoured for this request: the
 * source adapter's declared support, plus Gomexo's own optional checks
 * (available only when an admin enabled them; review recency also needs
 * Outscraper as the primary, since it reads Outscraper's reviews endpoint).
 */
function filterSupportOf(snap: ProviderSnapshot | null, cfg: SearchConfig): Partial<Record<FilterKey, FilterSupport>> {
  const p = snap ? primaryOf(snap) : null
  const base = (p && getAdapter(p.adapterKey)?.capabilities.filterSupport) || {}
  return {
    ...base,
    reviewRecency: cfg.reviewRecencyEnabled && p?.adapterKey === "outscraper" && !p.isDemo ? "ENRICHMENT" : "UNSUPPORTED",
    websiteCheck: cfg.websiteCheckEnabled && !!p && !p.isDemo ? "ENRICHMENT" : "UNSUPPORTED",
  }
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
  let snap: ProviderSnapshot | null = null
  try {
    snap = await buildProviderSnapshot(query)
    isDemo = snap.isDemo
    charging = !snap.isDemo || snap.demoChargesCredits
  } catch (e) {
    providerAvailable = false
    providerMessage = e instanceof AppError ? e.message : "مصدر البيانات غير متاح"
  }
  const trialRemaining = Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed)
  const maxCredits = req.mode === "PREVIEW" || !charging ? 0 : requestedCount * cfg.creditsPerRecord
  const notes = [
    "مش بيتخصم من رصيدك غير العملاء اللي وصلوك فعلًا، المكرر وغير المكتمل مش بيتحسب.",
    "الرقم ده الحد الأقصى. لو لقينا عدد أقل، الباقي بيرجع لرصيدك.",
    "مش كل نتيجة فيها موقع أو إيميل — الحقول اللي مش موجودة هتبان «غير متاح».",
  ]
  if (hasLocalPostFilter(query.filters)) {
    notes.push(`الفلاتر المتقدمة بتتطبق عندنا بعد ما البيانات تيجي من المصدر: ممكن نراجع لحد ${cfg.postFilterMaxFactor}× العدد المطلوب، وممكن الحملة تخلص بعدد أقل لو الفلاتر ضيقة — ومش بيتخصم من رصيدك غير اللي يتسلّم.`)
  }
  if (isDemo) notes.unshift("وضع تجريبي: النتائج بيانات وهمية للتجربة فقط ومش حقيقية.")
  const filterSupport = filterSupportOf(snap, cfg)
  if (query.filters?.checkReviewRecency && filterSupport.reviewRecency === "ENRICHMENT") {
    notes.push(`فحص تاريخ آخر تقييم: طلب إضافي للمصدر لحد ${cfg.reviewMaxChecksPerJob} نشاط حالته مش واضحة، من غير خصم إضافي، وممكن الحملة تاخد وقت أطول. لو الفحص فشل، العميل مش بيتشال.`)
  }
  if (query.filters?.checkWebsites && filterSupport.websiteCheck === "ENRICHMENT") {
    notes.push("فحص المواقع: بنفتح الصفحة الرئيسية لكل موقع، من غير خصم إضافي. البطء أو الحماية بيتسجلوا «غير حاسم»، مش «الموقع واقع».")
  }
  if (req.mode === "PREVIEW") notes.unshift("معاينة مجانية: بعض الحقول هتكون مخفية جزئيًا لحد ما تفتحها من رصيدك.")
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
    filterSupport,
    unsupportedFilters: snap ? unsupportedFilters(query.filters, filterSupport) : [],
    enrichment: {
      reviewRecency: { available: filterSupport.reviewRecency === "ENRICHMENT", maxChecksPerCampaign: cfg.reviewMaxChecksPerJob, reviewsPerPlace: cfg.reviewsPerCheck, extraCredits: 0 },
      websiteCheck: { available: filterSupport.websiteCheck === "ENRICHMENT", extraCredits: 0 },
    },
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
  /** Campaign size the visitor intends to buy (kept on free previews for the upgrade step). */
  targetCount?: number | null
  /** The saved audience plan this campaign executes (set by server/plans/launch.ts only). */
  audiencePlanId?: string | null
}

export async function createSearchJob(
  userId: string,
  input: SearchRequest | unknown,
  clientKey: string,
  campaign?: CampaignOptions,
  ctx: { ip?: string | null } = {},
): Promise<SearchJob> {
  const req = searchRequestSchema.parse(input)
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(clientKey)) throw new AppError("VALIDATION_FAILED", "Idempotency-Key غير صالح")
  const idempotencyKey = `${userId}:${clientKey}`
  const existing = await prisma.searchJob.findUnique({ where: { idempotencyKey } })
  if (existing) return existing

  const cfg = await getConfig("search")
  const query = canonicalizeQuery(req)
  // A paid plan runs its whole package in one campaign: these limits are for searches people type in.
  // Spending stays capped by the provider and AI budgets.
  if (!campaign?.audiencePlanId && req.requestedCount > cfg.maxRequestedPerJob) {
    throw new AppError("VALIDATION_FAILED", `أقصى عدد في البحث الواحد ${cfg.maxRequestedPerJob}`)
  }
  const [active, today] = await Promise.all([
    prisma.searchJob.count({ where: { userId, status: { in: ["QUEUED", "RUNNING"] } } }),
    prisma.searchJob.count({ where: { userId, createdAt: { gte: startOfUtcDay() } } }),
  ])
  if (active >= cfg.maxActiveJobsPerUser) throw new AppError("RATE_LIMITED", "عندك عمليات بحث شغالة. استنى لما تخلص.")
  if (today >= cfg.maxJobsPerUserPerDay) throw new AppError("RATE_LIMITED", "وصلت للحد اليومي لعمليات البحث.")

  const snapshot = await buildProviderSnapshot(query)
  // Never pretend: a filter the source can't honour refuses the job instead of being ignored.
  const notHonoured = unsupportedFilters(query.filters, filterSupportOf(snapshot, cfg))
  if (notHonoured.length) {
    throw new AppError("VALIDATION_FAILED", "في فلاتر مش متاحة مع مصدر البيانات الحالي — شيلها وجرّب تاني.", { unsupportedFilters: notHonoured })
  }
  // Real-data free previews spend a shared source allowance: platform, network and mailbox limits.
  const realTrial = req.mode === "PREVIEW" && !snapshot.isDemo
  if (realTrial) await assertTrialAllowed(userId, ctx.ip)
  const charging = req.mode === "PAID" && (!snapshot.isDemo || snapshot.demoChargesCredits)
  const targetCount = campaign?.targetCount && campaign.targetCount > 0 ? Math.min(campaign.targetCount, cfg.maxRequestedPerJob) : null
  const jobSnapshot: JobSnapshot = {
    ...snapshot,
    pricing: { creditsPerRecord: cfg.creditsPerRecord, charging },
    ...(targetCount ? { funnel: { targetCount } } : {}),
  }
  const requestedCount = req.requestedCount
  const cost = charging ? requestedCount * cfg.creditsPerRecord : 0
  const ai = campaign?.productMode === "AI_PROSPECTING" ? await planAiUnits(userId, campaign, requestedCount, snapshot.isDemo, charging) : null
  // Basic campaigns keep their business profile/offer too, so the campaign can be repeated or upgraded exactly.
  const basicProfileId = !ai && campaign?.businessProfileId ? await ownedProfileId(userId, campaign.businessProfileId) : null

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
          ...(campaign?.audiencePlanId ? { audiencePlanId: campaign.audiencePlanId } : {}),
          ...(ai
            ? {
                businessProfileId: ai.businessProfileId, offerOverride: campaign?.offerOverride?.trim() || null,
                aiStatus: "PENDING", aiRequested: requestedCount, aiReserved: ai.aiReserve,
                researchRequested: ai.researchCount, researchReserved: ai.researchReserve, aiCostEgp: 0,
              }
            : basicProfileId
              ? { businessProfileId: basicProfileId, offerOverride: campaign?.offerOverride?.trim() || null }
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
    if (realTrial) await recordTrialClaim(userId, job.id).catch((e) => logger.warn({ err: e, jobId: job.id }, "trial claim not recorded"))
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
/** Free-preview endings speak about the preview, never about credits. */
const PREVIEW_ENDINGS = {
  none: "المعاينة مارجعتش شركات للنوع والمنطقة دول. المعاينة المجانية رجعتلك، جرّب نوع نشاط أو منطقة تانية.",
  sourceLimit: "مصدر البيانات وصل لحده النهارده. المعاينة المجانية رجعتلك، جرّب تاني بكرة.",
  sourceError: "مصدر البيانات واجه مشكلة. المعاينة المجانية رجعتلك، جرّب تاني بعد شوية.",
  partial: "دي كل الشركات اللي لقيناها في المعاينة، والباقي من المعاينة المجانية رجعلك.",
}

function previewEnding(delivered: number, errorCode: string | null | undefined) {
  if (delivered > 0) return PREVIEW_ENDINGS.partial
  return errorCode === "BUDGET_EXCEEDED" ? PREVIEW_ENDINGS.sourceLimit : errorCode === "PROVIDER_ERROR" || errorCode === "PROVIDER_BUSY" ? PREVIEW_ENDINGS.sourceError : PREVIEW_ENDINGS.none
}

export async function finalizeJob(
  jobId: string,
  target: "COMPLETED" | "PARTIAL" | "FAILED" | "CANCELLED",
  info: { errorCode?: string | null; errorMessage?: string | null; metrics?: Record<string, unknown> } = {},
) {
  const result = await withTransaction(async (tx: Tx) => {
    const job = await tx.searchJob.findUniqueOrThrow({ where: { id: jobId } })
    if (isTerminal(job.status)) return { job, settled: false }
    const agg = await tx.searchResult.aggregate({ where: { searchJobId: jobId }, _sum: { chargedCredits: true }, _count: true })
    const delivered = agg._count
    // A free preview with nothing to show is a failure, not "partial" — and it says so in trial terms.
    const preview = job.mode === "PREVIEW" && target !== "CANCELLED" && delivered < job.requestedCount
    const status = preview && delivered === 0 && target === "PARTIAL" ? "FAILED" : target
    const errorMessage = preview ? previewEnding(delivered, info.errorCode) : info.errorMessage ?? null
    assertTransition(job.status, status)
    const charge = Math.min(agg._sum.chargedCredits ?? 0, job.reservedCredits)
    const release = job.reservedCredits - charge

    const moved = await tx.searchJob.updateMany({
      where: { id: jobId, status: job.status },
      data: {
        status,
        fulfilledCount: delivered,
        actualCharged: charge,
        releasedCredits: release,
        progress: 100,
        finishedAt: new Date(),
        errorCode: info.errorCode ?? null,
        errorMessage,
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
      data: { jobId, type: status, message: `انتهى البحث: ${delivered} نتيجة، اتخصم ${charge} كريدت ورجع ${release}`, data: { delivered, charge, release, errorCode: info.errorCode ?? null } },
    })
    const updated = await tx.searchJob.findUniqueOrThrow({ where: { id: jobId } })
    return { job: updated, settled: true }
  })
  if (result.settled) {
    const j = result.job
    // The audience plan this campaign executed is done (its results live on the campaign).
    if (j.audiencePlanId) {
      const stopped = j.status === "FAILED" || j.status === "CANCELLED"
      // A stopped campaign leaves the plan paid and relaunchable (its unused credits were released above).
      await prisma.audiencePlan
        .updateMany({ where: { id: j.audiencePlanId, searchJobId: j.id }, data: stopped ? { status: "PAID", searchJobId: null, launchError: j.errorCode ?? j.status } : { status: "COMPLETED" } })
        .catch(() => {})
    }
    // Funnel: first successful PAID campaign (exactly once per user, real data only).
    if ((j.status === "COMPLETED" || j.status === "PARTIAL") && j.mode === "PAID" && !j.isDemo && j.fulfilledCount > 0) {
      await trackServer("first_campaign_completed", { userId: j.userId, dedupeKey: `first_campaign_completed:${j.userId}`, props: { jobId: j.id, delivered: j.fulfilledCount } })
    }
    // Notification copy only (settlement above is unchanged).
    const previewJob = j.mode === "PREVIEW"
    const title = previewJob
      ? j.fulfilledCount > 0 ? "المعاينة المجانية جاهزة" : j.status === "CANCELLED" ? "المعاينة اتلغت" : "المعاينة مارجعتش شركات"
      : j.status === "FAILED" ? "الحملة وقفت" : j.status === "CANCELLED" ? "الحملة اتلغت" : "حملتك جاهزة"
    const body = previewJob
      ? j.fulfilledCount > 0 ? `لقينا ${j.fulfilledCount} شركة في المعاينة. شوفها وقرر تكمّل الحملة ولا لأ.` : j.errorMessage ?? "المعاينة المجانية رجعتلك."
      : `وصلك ${j.fulfilledCount} عميل من ${j.requestedCount}. اتخصم ${j.actualCharged} من رصيدك${j.releasedCredits ? ` ورجعلك ${j.releasedCredits}` : ""}.${j.fulfilledCount > 0 ? " افتحها وابدأ التواصل." : ""}`
    await notifyUser({ userId: j.userId, type: `SEARCH_${j.status}`, title, body, link: `/dashboard/results/${j.id}` }).catch((e) => logger.warn({ err: e }, "notify failed"))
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

/** The profile id if it belongs to this user and isn't archived, else null. */
async function ownedProfileId(userId: string, profileId: string) {
  if (!/^[a-f0-9]{24}$/.test(profileId)) return null
  const p = await prisma.businessProfile.findUnique({ where: { id: profileId }, select: { userId: true, archivedAt: true } })
  return p && p.userId === userId && !p.archivedAt ? profileId : null
}

/** Validate an AI campaign and compute the units to reserve. */
async function planAiUnits(userId: string, campaign: CampaignOptions, requestedCount: number, isDemo: boolean, charging: boolean) {
  const aiCfg = await getConfig("ai")
  if (!isDemo || !aiCfg.mockForDemo) {
    const avail = await aiAvailability(aiCfg)
    if (!avail.available) throw new AppError("AI_UNAVAILABLE", `${avail.reason} تقدر تكمّل بوضع «بيانات فقط».`)
  }
  if (!campaign.audiencePlanId && requestedCount > aiCfg.maxLeadsPerCampaign) {
    throw new AppError("VALIDATION_FAILED", `أقصى عدد في حملة الذكاء الاصطناعي ${aiCfg.maxLeadsPerCampaign}`)
  }
  const profileId = campaign.businessProfileId
  if (!profileId || !/^[a-f0-9]{24}$/.test(profileId)) throw new AppError("VALIDATION_FAILED", "اختار ملف شركتك الأول")
  const profile = await prisma.businessProfile.findUnique({ where: { id: profileId } })
  if (!profile || profile.userId !== userId || profile.archivedAt) throw new AppError("NOT_FOUND", "ملف الشركة غير موجود")
  const researchCount = aiCfg.deepResearchEnabled ? Math.max(0, Math.min(campaign.deepResearchCount ?? 0, campaign.audiencePlanId ? Infinity : aiCfg.maxDeepResearchPerCampaign, requestedCount)) : 0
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
      intent: f.intent, mode: job.mode, categoryKey: f.categoryKey, categoryKeys: f.categoryKeys ?? null, keywords: f.keywords, searchTerms: f.searchTerms ?? null, governorateKey: f.governorateKey,
      cityKey: f.cityKey, districtKey: f.districtKey, requestedCount: remaining, requirePhone: f.requirePhone, requireWebsite: f.requireWebsite,
      // A retry must deliver the SAME campaign: keep the lead filters.
      filters: f.filters ?? null,
    },
    clientKey,
    job.productMode === "AI_PROSPECTING"
      ? { productMode: "AI_PROSPECTING", businessProfileId: job.businessProfileId, campaignName: job.campaignName, offerOverride: job.offerOverride, deepResearchCount: job.researchRequested ?? 0 }
      : undefined,
  )
}
