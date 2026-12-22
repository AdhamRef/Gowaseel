import type { Prisma, SearchJob } from "@prisma/client"
import { prisma, isUniqueViolation } from "../db"
import { getConfig } from "../config/adminConfig"
import type { SearchConfig } from "../config/defaults"
import { getAdapter } from "../providers/registry"
import { isRetiredAdapter } from "../providers/sources"
import { computeVendorCost, estimatePageCostEgp, toEgp } from "../providers/cost"
import { checkBudget } from "../providers/budget"
import { fitLimitToRequests, isFreeMode, pageRequests, quotaDecision, quotaUsage, recordsRemaining, requestsRemaining, trialShareOf } from "../providers/freeTier"
import { isCircuitOpen, recordProviderFailure, recordProviderSuccess } from "../providers/circuit"
import { getActivePolicy } from "../providers/routing"
import { ProviderError, type ProviderPage } from "../providers/types"
import { consumeRateLimit } from "../ratelimit"
import { findSuppressed } from "../suppression"
import type { CanonicalQuery } from "../search/query"
import { finalizeJob, type JobSnapshot } from "../search/service"
import { childLogger } from "../logger"
import { normalizeRaw } from "./normalize"
import { qualify, type QualificationRules } from "./qualify"
import { persistBusiness } from "./persist"
import { enrichBusinessWebsite } from "./enrich"
import { applyLeadFilters, hasHardAttributeFilter, hasLocalPostFilter, preferenceScore } from "./filters"
import type { NormalizedBusiness } from "./normalize"
import { ACTIVITY_RANK } from "../validation/assess"
import { assessLead, businessValidationData, evidenceFromFresh, evidenceFromStored, resultValidationData, subjectFromBusiness, subjectFromNormalized, type LeadAssessment, type StoredValidation } from "../validation/pipeline"
import { storedReviewUsable } from "../validation/reviews"
import type { WebsiteCheck } from "../validation/website"
import { recordReviewUsage, reviewAllowance, runWebsiteChecks } from "../validation/enrichment"
import { fetchLatestReviews } from "../providers/adapters/outscraperReviews"

export const LOCK_MS = 5 * 60_000
const MAX_ATTEMPTS = 3
/** Runaway guard: 50 pages, more only for large paid packages (sources return ~20 records a page). */
const maxPagesFor = (requested: number) => Math.max(50, Math.ceil((requested * 1.5) / 20))

export interface ProcessOptions {
  workerId: string
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  /** Website reachability checker (tests inject one; default = SSRF-safe safeGet). */
  checkWebsite?: (url: string) => Promise<WebsiteCheck>
}

/** Atomically claim a QUEUED job (or a RUNNING job whose lock expired). */
export async function claimJob(jobId: string, workerId: string): Promise<SearchJob | null> {
  const now = new Date()
  const res = await prisma.searchJob.updateMany({
    where: {
      id: jobId,
      cancelRequested: false,
      OR: [{ status: "QUEUED" }, { status: "RUNNING", lockedUntil: { lt: now } }],
    },
    data: { status: "RUNNING", lockedBy: workerId, lockedUntil: new Date(now.getTime() + LOCK_MS), attempts: { increment: 1 } },
  })
  if (res.count !== 1) {
    // A queued job cancelled before pickup is settled here.
    const j = await prisma.searchJob.findUnique({ where: { id: jobId } })
    if (j?.status === "QUEUED" && j.cancelRequested) await finalizeJob(jobId, "CANCELLED", { errorCode: "CANCELLED_BY_USER" })
    return null
  }
  const job = await prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
  if (!job.startedAt) await prisma.searchJob.update({ where: { id: jobId }, data: { startedAt: now } })
  return job
}

interface RunState {
  delivered: number
  raw: number
  duplicates: number
  rejected: number
  cacheHits: number
  spentEgp: number
  errors: { provider: string; message: string }[]
  budgetStop: string | null
  /** Source records excluded by the customer's lead filters (local post-filter). */
  filteredOut: number
  /** Records returned by paid sources in this run (post-filter cost cap). */
  sourceRecords: number
  /** Validation exclusions by reason (closed, below the customer's minimums...). */
  exclusions: Record<string, number>
  /** Delivered leads routed to the lower-confidence group. */
  lowerConfidence: number
  /** Review-recency checks by outcome. */
  reviewChecks: Record<string, number>
  /** Website reachability checks by outcome. */
  websiteChecks: Record<string, number>
  /** Source records normalized in this run (before any gate). */
  normalized: number
  /** Pre-validation rejections by reason (suppressed, lead filter, qualification). */
  rejections: Record<string, number>
  perProvider: Record<string, { raw: number; delivered: number; duplicates: number; rejected: number; costEgp: number; calls: number; errors: number }>
}

async function event(jobId: string, type: string, message: string, data?: Record<string, unknown>) {
  await prisma.searchJobEvent.create({ data: { jobId, type, message, data: data as Prisma.InputJsonValue | undefined } })
}

/**
 * Durable per-job memo for providers (survives retries and worker crashes):
 * paid async sources keep their vendor task id here so a retry resumes the
 * same task instead of paying for a new one.
 */
function jobMemo(jobId: string, providerKey: string) {
  const type = "PROVIDER_MEMO"
  return {
    async get(key: string) {
      const e = await prisma.searchJobEvent.findFirst({ where: { jobId, type, message: `${providerKey}:${key}` }, orderBy: { createdAt: "desc" }, select: { data: true } })
      const v = (e?.data as { value?: unknown } | null)?.value
      return typeof v === "string" && v ? v : null
    },
    async set(key: string, value: string) {
      await prisma.searchJobEvent.create({ data: { jobId, type, message: `${providerKey}:${key}`, data: { value } } })
    },
  }
}

async function cancelRequested(jobId: string) {
  const j = await prisma.searchJob.findUnique({ where: { id: jobId }, select: { cancelRequested: true } })
  return !!j?.cancelRequested
}

async function heartbeat(job: SearchJob, workerId: string, s: RunState) {
  await prisma.searchJob.updateMany({
    where: { id: job.id, lockedBy: workerId, status: "RUNNING" },
    data: {
      lockedUntil: new Date(Date.now() + LOCK_MS),
      rawCount: s.raw,
      duplicateCount: s.duplicates,
      rejectedCount: s.rejected,
      cacheHits: s.cacheHits,
      fulfilledCount: s.delivered,
      costActualEgp: s.spentEgp,
      progress: Math.min(99, Math.floor((s.delivered / Math.max(1, job.requestedCount)) * 100)),
    },
  })
}

async function callWithRetry<T>(
  fn: () => Promise<T>,
  retries: number,
  sleep: (ms: number) => Promise<void>,
): Promise<{ page: T; retries: number }> {
  let attempt = 0
  for (;;) {
    try {
      return { page: await fn(), retries: attempt }
    } catch (e) {
      const retryable = e instanceof ProviderError ? e.retryable : true
      if (!retryable || attempt >= retries) throw e
      // Exponential backoff with full jitter.
      await sleep(Math.random() * Math.min(10_000, 500 * 2 ** attempt))
      attempt++
    }
  }
}

export async function processSearchJob(jobId: string, opts: ProcessOptions) {
  const log = childLogger({ jobId, workerId: opts.workerId })
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const job = await claimJob(jobId, opts.workerId)
  if (!job) return { status: "SKIPPED" as const }

  try {
    return await run(job, opts, sleep)
  } catch (e) {
    log.error({ err: e instanceof Error ? e.message : e }, "job crashed")
    const fresh = await prisma.searchJob.findUnique({ where: { id: jobId } })
    if (fresh && fresh.status === "RUNNING") {
      if (fresh.attempts < MAX_ATTEMPTS) {
        await prisma.searchJob.updateMany({ where: { id: jobId, status: "RUNNING" }, data: { status: "QUEUED", lockedBy: null, lockedUntil: null } })
        await event(jobId, "REQUEUED", "حصل خطأ مؤقت — هنعيد المحاولة", { attempt: fresh.attempts })
        throw e // let BullMQ apply backoff
      }
      const delivered = await prisma.searchResult.count({ where: { searchJobId: jobId } })
      await finalizeJob(jobId, delivered > 0 ? "PARTIAL" : "FAILED", { errorCode: "WORKER_ERROR", errorMessage: "حصل خطأ داخلي أثناء البحث" })
    }
    return { status: "FAILED" as const }
  }
}

async function run(job: SearchJob, opts: ProcessOptions, sleep: (ms: number) => Promise<void>) {
  const log = childLogger({ jobId: job.id })
  const snapshot = job.providerSnapshot as unknown as JobSnapshot
  const query = job.filters as unknown as CanonicalQuery
  const cfg: SearchConfig = await getConfig("search")
  const policy = await getActivePolicy()
  const rules: QualificationRules = {
    anyOf: cfg.qualificationAnyOf,
    requirePhone: query.requirePhone,
    requireWebsite: query.requireWebsite,
    minCoverageScore: cfg.minCoverageScore,
    providerRequiredFields: [],
  }
  const filters = query.filters ?? null
  // Filters applied after retrieval cost extra source records: cap them per job.
  const postFilter = hasLocalPostFilter(filters)
  const sourceRecordCap = postFilter ? job.requestedCount * cfg.postFilterMaxFactor : Number.POSITIVE_INFINITY
  const chargePerRecord = snapshot.pricing.charging ? snapshot.pricing.creditsPerRecord : 0
  const visibility = job.mode === "PREVIEW" ? "PREVIEW" : "UNLOCKED"

  const existing = await prisma.searchResult.findMany({ where: { searchJobId: job.id }, select: { businessId: true, position: true } })
  const inJob = new Set(existing.map((r) => r.businessId))
  // Review candidates of businesses delivered in this run (probable duplicates).
  const probableDuplicates = new Set<string>()
  let position = existing.reduce((m, r) => Math.max(m, r.position), 0)
  const s: RunState = {
    delivered: existing.length, raw: job.rawCount, duplicates: job.duplicateCount, rejected: job.rejectedCount,
    cacheHits: job.cacheHits, spentEgp: job.costActualEgp, errors: [], budgetStop: null, perProvider: {}, filteredOut: 0, sourceRecords: 0,
    exclusions: {}, lowerConfidence: 0, reviewChecks: {}, websiteChecks: {}, normalized: 0, rejections: {},
  }
  const remaining = () => job.requestedCount - s.delivered

  /** Deliver one business id into the job if unique for this job and user. */
  const deliver = async (businessId: string, fromCache: boolean, assessment: LeadAssessment) => {
    if (remaining() <= 0) return false
    if (inJob.has(businessId) || probableDuplicates.has(businessId)) {
      s.duplicates++
      return false
    }
    // The user already received this business in another job: never charge twice.
    const owned = await prisma.searchResult.findFirst({ where: { userId: job.userId, businessId, searchJobId: { not: job.id } }, select: { id: true } })
    if (owned) {
      s.duplicates++
      return false
    }
    try {
      await prisma.searchResult.create({
        data: {
          searchJobId: job.id, userId: job.userId, businessId, visibility, position: ++position,
          chargedCredits: job.mode === "PAID" ? chargePerRecord : 0, fromCache, isDemo: job.isDemo,
          unlockedAt: visibility === "UNLOCKED" ? new Date() : null,
          ...resultValidationData(assessment),
        },
      })
    } catch (e) {
      if (isUniqueViolation(e)) {
        s.duplicates++
        return false
      }
      throw e
    }
    inJob.add(businessId)
    s.delivered++
    if (assessment.decision.tier === "LOWER_CONFIDENCE") s.lowerConfidence++
    // Publish the count per row so the live header keeps pace with the table
    // (a slow provider page can take many seconds to finish).
    await heartbeat(job, opts.workerId, s)
    if (cfg.enrichmentEnabled && !job.isDemo) await enrichBusinessWebsite(businessId, job.id, cfg.evidenceRetentionDays)
    return true
  }

  const exclude = (reason: string) => {
    s.rejected++
    s.exclusions[reason] = (s.exclusions[reason] ?? 0) + 1
    // A customer minimum is a filter the customer chose.
    if (reason === "ACTIVITY_BELOW_MIN" || reason === "STATUS_UNKNOWN_EXCLUDED") s.filteredOut++
  }
  const saveValidation = (businessId: string, a: LeadAssessment, now: Date) =>
    prisma.business.update({ where: { id: businessId }, data: businessValidationData(a, now) }).catch((e) => log.warn({ err: e instanceof Error ? e.message : e, businessId }, "validation not saved"))

  /**
   * Website reachability and review recency for the leads that can still be
   * delivered from this page. Review checks run only where they can change
   * the outcome (activity uncertain, or the customer asked for high
   * confidence), reuse recent stored results, and stay inside the job cap and
   * the free allowance / spend caps. A failed or skipped check never rejects
   * a lead — the other evidence decides.
   */
  let reviewConfig: JobSnapshot["chain"][number] | null = null
  const gatherEvidence = async (leads: PageLead[], now: Date) => {
    const need = Math.max(1, Math.ceil(remaining() * 1.5) + 2)
    const open = leads.filter((l) => !l.gate && l.a && (!l.a.decision.exclude || l.a.decision.exclude === "ACTIVITY_BELOW_MIN"))
    const reassess = (l: PageLead) => {
      l.a = assessLead(subjectFromNormalized(l.nb), l.a!.evidence, query, cfg, now)
    }

    // Research depth is the customer's choice per campaign; the admin flag makes it available.
    if (cfg.websiteCheckEnabled && filters?.checkWebsites) {
      const fresh = (l: PageLead) => !!l.a!.evidence.website?.checkedAt && now.getTime() - l.a!.evidence.website.checkedAt.getTime() <= cfg.websiteCheckRefreshDays * 86400_000
      const targets = open.filter((l) => l.nb.website && !fresh(l)).slice(0, need)
      if (targets.length) {
        const results = await runWebsiteChecks(targets.map((l) => l.nb.website!), opts.checkWebsite)
        for (const l of targets) {
          const r = results.get(l.nb.website!)
          if (!r) continue
          l.a!.evidence.website = { status: r.status, detail: r.detail, checkedAt: new Date(r.checkedAt), fresh: true }
          s.websiteChecks[r.status] = (s.websiteChecks[r.status] ?? 0) + 1
          reassess(l)
        }
      }
    }

    if (cfg.reviewRecencyEnabled && filters?.checkReviewRecency && reviewConfig) {
      const minActivity = filters?.minActivity ?? "any"
      const wants = open
        .filter((l) => l.nb.externalId && (l.a!.activity.state === "uncertain" || (minActivity === "high" && l.a!.activity.state === "medium_confidence")))
        .filter((l) => !storedReviewUsable(l.stored, cfg, now))
        .slice(0, need)
      if (!wants.length) return
      const rc = reviewConfig
      const allowance = await reviewAllowance({ config: rc, cfg, jobId: job.id, wanted: wants.length, jobSpentEgp: s.spentEgp, globalDailyCapEgp: policy.globalDailySpendCapEgp })
      let checked = wants.slice(0, allowance.places)
      let skipReason = allowance.reason
      if (checked.length && rc.rateLimitPerMinute > 0 && !(await consumeRateLimit(`provider:${rc.key}`, rc.rateLimitPerMinute, 60)).allowed) {
        checked = []
        skipReason = "RATE_LIMITED"
      }
      const skipped = wants.slice(checked.length)
      for (const l of skipped) {
        l.a!.evidence.review = { status: "SKIPPED", latestReviewAt: null, checkedAt: null, source: null, fresh: false }
        s.reviewChecks.SKIPPED = (s.reviewChecks.SKIPPED ?? 0) + 1
      }
      if (skipped.length) await event(job.id, "REVIEW_CHECK_SKIPPED", `اتخطّينا فحص تاريخ آخر تقييم لـ ${skipped.length} شركة (حد التكلفة) — اتقيّمت بباقي الأدلة`, { reason: skipReason, count: skipped.length })
      if (!checked.length) return
      const started = Date.now()
      const ids = checked.map((l) => l.nb.externalId!)
      try {
        const { page: r } = await callWithRetry(
          () => fetchLatestReviews(ids, { config: rc, signal: new AbortController().signal, fetchImpl: opts.fetchImpl ?? fetch, getSecret: (k) => process.env[k], memo: jobMemo(job.id, rc.key) }, { perPlace: cfg.reviewsPerCheck, now }),
          rc.retryCount,
          sleep,
        )
        const cost = await recordReviewUsage({ config: rc, jobId: job.id, places: ids.length, requests: r.requests, billedReviews: r.billedReviews, latencyMs: Date.now() - started })
        s.spentEgp += cost
        for (const l of checked) {
          const ev = r.byId.get(l.nb.externalId!)
          if (!ev) continue
          l.a!.evidence.review = { status: ev.status, latestReviewAt: ev.latestReviewAt ?? l.stored?.latestReviewAt ?? null, checkedAt: ev.checkedAt, source: ev.source, fresh: true }
          s.reviewChecks[ev.status] = (s.reviewChecks[ev.status] ?? 0) + 1
          reassess(l)
        }
      } catch (e) {
        const message = e instanceof Error ? e.message : "review check failed"
        await recordReviewUsage({ config: rc, jobId: job.id, places: ids.length, requests: 1, billedReviews: 0, latencyMs: Date.now() - started, error: message })
        await event(job.id, "REVIEW_CHECK_FAILED", "فحص تاريخ آخر تقييم ما نجحش — كمّلنا بباقي الأدلة", { count: ids.length, kind: e instanceof ProviderError ? e.kind : "UNKNOWN" })
        log.warn({ err: message, places: ids.length }, "review recency check failed")
        for (const l of checked) {
          // Keep a date retrieved earlier; the failure itself is not evidence of anything.
          l.a!.evidence.review = { status: "FAILED", latestReviewAt: l.stored?.latestReviewAt ?? null, checkedAt: now, source: "outscraper:google-maps-reviews", fresh: true }
          s.reviewChecks.FAILED = (s.reviewChecks.FAILED ?? 0) + 1
          reassess(l)
        }
      }
    }
  }

  await event(job.id, "STARTED", "بدأ البحث", { attempt: job.attempts, providers: snapshot.chain.map((c) => c.key) })

  for (const config of snapshot.chain) {
    if (remaining() <= 0) break
    if (config.adapterKey === "outscraper") reviewConfig = config
    const adapter = getAdapter(config.adapterKey)
    const stats = (s.perProvider[config.key] = { raw: 0, delivered: 0, duplicates: 0, rejected: 0, costEgp: 0, calls: 0, errors: 0 })
    // Jobs queued before a source was retired (or retried later) must never call it.
    if (isRetiredAdapter(config.adapterKey)) {
      await event(job.id, "PROVIDER_SKIPPED", "مصدر البيانات ده اتوقف نهائيًا ومش بيتستخدم", { provider: config.key, reason: "PROVIDER_RETIRED" })
      continue
    }
    if (!adapter) {
      await event(job.id, "PROVIDER_SKIPPED", "مصدر البيانات غير متاح", { provider: config.key })
      continue
    }
    // The cache stores no source ratings/status: it can't judge those filters, so it doesn't serve the job.
    if (config.adapterKey === "local_cache" && hasHardAttributeFilter(filters)) {
      await event(job.id, "PROVIDER_SKIPPED", "الشركات المحفوظة عندنا مفيهاش بيانات التقييم والحالة — هنجيب من المصدر مباشرة", { provider: config.key, reason: "FILTERS_NEED_SOURCE_DATA" })
      continue
    }
    // An admin may have disabled the provider after this job was queued.
    const live = await prisma.sourceProvider.findUnique({ where: { key: config.key }, select: { enabled: true } })
    if (live && !live.enabled) {
      await event(job.id, "PROVIDER_SKIPPED", "مصدر البيانات متوقف من الإدارة", { provider: config.key })
      continue
    }
    if (await isCircuitOpen(config.key)) {
      await event(job.id, "PROVIDER_SKIPPED", "مصدر البيانات متوقف مؤقتًا بسبب أخطاء متكررة", { provider: config.key })
      continue
    }
    let cursor: string | null = null
    for (let pageNo = 0; pageNo < maxPagesFor(job.requestedCount) && remaining() > 0; pageNo++) {
      if (await cancelRequested(job.id)) {
        await event(job.id, "CANCELLING", "اتطلب إلغاء — بنقفل البحث")
        return finalizeJob(job.id, "CANCELLED", { errorCode: "CANCELLED_BY_USER", metrics: metrics(s) })
      }
      await heartbeat(job, opts.workerId, s)
      const paidSource = !adapter.capabilities.isDemo && config.adapterKey !== "local_cache"
      if (postFilter && paidSource && s.sourceRecords >= sourceRecordCap) {
        s.budgetStop = "POST_FILTER_CAP"
        await event(job.id, "POST_FILTER_STOP", `راجعنا ${s.sourceRecords} شركة من المصدر والفلاتر استبعدت ${s.filteredOut} — وقفنا عشان التكلفة`, { provider: config.key, sourceRecords: s.sourceRecords, filteredOut: s.filteredOut })
        break
      }
      // Over-fetch a little: some rows will be duplicates/unqualified (more when filters apply after retrieval).
      let limit = Math.max(1, Math.min(config.maxRecordsPerRequest, adapter.capabilities.maxPageSize, Math.ceil(remaining() * (postFilter ? 2 : 1.5)) + 2))
      // Free mode: stay inside the vendor's free allowance — never spend money.
      if (isFreeMode(adapter, config.costModel, config.fxRateToEgp, limit)) {
        const usage = await quotaUsage(adapter, config.key)
        // Free previews only use the first share of the allowance; the rest stays for paying customers.
        const quota = job.mode === "PREVIEW" && usage.quota ? trialShareOf(usage.quota) : usage.quota
        const used = { today: usage.usedToday, month: usage.usedMonth }
        const left = recordsRemaining(quota, used)
        if (left !== null) limit = Math.min(limit, left)
        const reqLeft = requestsRemaining(quota, used)
        if (reqLeft !== null) limit = fitLimitToRequests(adapter, limit, reqLeft)
        const q = quotaDecision(quota, adapter.capabilities.pricing.model, used, { requests: pageRequests(adapter, Math.max(1, limit)), records: limit })
        if (limit <= 0 || !q.allowed) {
          s.budgetStop = q.reason ?? "FREE_QUOTA_EXHAUSTED"
          await event(job.id, "FREE_QUOTA_STOP", "وصلنا للحد المسموح لمصدر البيانات — وقفنا عشان منصرفش من غير موافقة", { provider: config.key, reason: s.budgetStop })
          break
        }
      }
      const projected = estimatePageCostEgp(config.costModel, config.fxRateToEgp, limit)
      const budget = await checkBudget({ config, projectedCostEgp: projected, jobSpentEgp: stats.costEgp, globalDailyCapEgp: policy.globalDailySpendCapEgp })
      if (!budget.allowed) {
        s.budgetStop = budget.reason
        await event(job.id, "BUDGET_STOP", "وصلنا لحد الميزانية المسموح لهذا المصدر — وقفنا عشان منصرفش أكتر", { provider: config.key, reason: budget.reason })
        break
      }
      if (config.rateLimitPerMinute > 0) {
        // Politeness is a hard limit: after ~1 minute of waiting, stop rather than call anyway.
        let allowed = false
        for (let wait = 0; wait < 12 && !allowed; wait++) {
          const rl = await consumeRateLimit(`provider:${config.key}`, config.rateLimitPerMinute, 60)
          allowed = rl.allowed
          if (!allowed) await sleep(Math.min(5000, Math.max(250, rl.resetAt.getTime() - Date.now())))
        }
        if (!allowed) {
          s.budgetStop = "RATE_LIMITED"
          await event(job.id, "RATE_LIMIT_STOP", "مصدر البيانات مشغول دلوقتي — وقفنا عشان نحترم حد الطلبات", { provider: config.key })
          break
        }
      }

      const started = Date.now()
      let page: ProviderPage
      let retries = 0
      try {
        const controller = new AbortController()
        const r = await callWithRetry(
          () => adapter.search(
            { query, jobId: job.id, userId: job.userId, limit, cursor, isDemoJob: job.isDemo },
            { config, signal: controller.signal, fetchImpl: opts.fetchImpl ?? fetch, getSecret: (k) => process.env[k], memo: jobMemo(job.id, config.key) },
          ),
          config.retryCount,
          sleep,
        )
        page = r.page
        retries = r.retries
      } catch (e) {
        const message = e instanceof Error ? e.message : "provider error"
        stats.errors++
        s.errors.push({ provider: config.key, message })
        await recordProviderFailure(config.key, message)
        await prisma.providerCostEvent.create({
          // The failed call still counts against free quotas (at least the page request was made).
          data: { providerKey: config.key, kind: "USAGE", searchJobId: job.id, errorCount: 1, requestCount: 1, currency: config.currency, fxRateToEgp: config.fxRateToEgp, configVersion: config.configVersion, note: message.slice(0, 200) },
        })
        await event(job.id, "PROVIDER_ERROR", "مصدر البيانات رجّع خطأ — وقفنا البحث", { provider: config.key, kind: e instanceof ProviderError ? e.kind : "UNKNOWN" })
        log.warn({ provider: config.key, err: message }, "provider failed")
        break
      }
      const latencyMs = Date.now() - started
      await recordProviderSuccess(config.key, latencyMs)
      stats.calls++

      const before = { delivered: s.delivered, duplicates: s.duplicates, rejected: s.rejected }
      const cachedIds = page.cachedBusinessIds ?? []
      if (cachedIds.length) {
        const rows = await prisma.business.findMany({ where: { id: { in: cachedIds }, status: "ACTIVE" } })
        for (const b of rows) {
          if (remaining() <= 0) break
          // Name/category filters can be judged on stored records (attribute filters skip the cache above).
          if (!applyLeadFilters({ displayName: b.displayName, rawCategories: b.rawCategories }, filters).pass) {
            s.rejected++
            s.filteredOut++
            continue
          }
          const q = qualify(b, rules)
          if (!q.qualified) {
            s.rejected++
            continue
          }
          // Stored evidence only (no new checks for cache hits).
          const now = new Date()
          const a = assessLead(subjectFromBusiness(b), evidenceFromStored(b, now), query, cfg, now)
          if (a.decision.exclude) {
            exclude(a.decision.exclude)
            continue
          }
          if (await deliver(b.id, true, a)) {
            s.cacheHits++
            await saveValidation(b.id, a, now)
          }
        }
      }

      if (paidSource) s.sourceRecords += page.items.length
      const normalized = page.items.map((raw) => normalizeRaw(raw, query, { isDemo: config.isDemo }))
      const suppressed = await findSuppressed(normalized.map((n) => ({ phones: n.phones, domain: n.domain, emails: n.emails })))
      const now = new Date()
      const stored = await storedValidationFor(config.adapterKey, normalized)
      s.normalized += normalized.length
      const reject = (key: string) => (s.rejections[key] = (s.rejections[key] ?? 0) + 1)

      // 1) Cheap gates, then evidence + the three assessments for what survives.
      const leads: PageLead[] = normalized.map((nb, i) => {
        const lead: PageLead = { nb, pref: preferenceScore(nb, filters), gate: null, stored: nb.externalId ? stored.get(nb.externalId) ?? null : null, a: null }
        const f = applyLeadFilters(nb, filters)
        if (suppressed.has(i)) lead.gate = "SUPPRESSED"
        // Hard lead filters (local post-filter): unknown values pass unless the customer excludes them.
        else if (!f.pass) {
          lead.gate = "FILTER"
          lead.reason = f.reason
        } else {
          lead.a = assessLead(subjectFromNormalized(nb), evidenceFromFresh(nb, config.adapterKey, lead.stored, now), query, cfg, now)
          // Closure is decided by validation (a confirmed closure is still persisted for history/dedupe).
          if (lead.a.decision.exclude !== "PERMANENTLY_CLOSED") {
            const q = qualify({ ...nb, closed: false, governorateKey: nb.geo.governorateKey }, { ...rules, providerRequiredFields: config.requiredFields })
            if (!q.qualified) {
              lead.gate = "UNQUALIFIED"
              lead.reason = q.reason
            }
          }
        }
        return lead
      })
      // 2) Optional extra evidence, bounded to roughly what this page can still deliver.
      if (!job.isDemo && !config.isDemo) await gatherEvidence(leads, now)

      // 3) Confirmed closures first (recorded), then deliverable leads best-first; preferences only ORDER.
      const rank = (l: PageLead) => (l.gate ? 3 : l.a!.decision.exclude === "PERMANENTLY_CLOSED" ? 0 : l.a!.decision.exclude ? 2 : 1)
      const order = leads
        .map((l, i) => ({ l, i }))
        .sort((x, y) => {
          const r = rank(x.l) - rank(y.l)
          if (r || rank(x.l) !== 1) return r || x.i - y.i
          const ax = x.l.a!
          const ay = y.l.a!
          return (
            (ax.decision.tier === "PRIMARY" ? 0 : 1) - (ay.decision.tier === "PRIMARY" ? 0 : 1) ||
            y.l.pref - x.l.pref ||
            ACTIVITY_RANK[ay.activity.state] - ACTIVITY_RANK[ax.activity.state] ||
            ay.match.score - ax.match.score ||
            x.i - y.i
          )
        })
      for (const { l } of order) {
        if (remaining() <= 0) break // early stop: don't persist beyond what's needed
        s.raw++
        stats.raw++
        if (l.gate) reject(l.reason ? `${l.gate}:${l.reason}` : l.gate)
        if (l.gate === "FILTER") {
          s.rejected++
          s.filteredOut++
          continue
        }
        if (l.gate) {
          s.rejected++
          continue
        }
        const a = l.a!
        if (a.decision.exclude) {
          exclude(a.decision.exclude)
          if (a.decision.exclude === "PERMANENTLY_CLOSED") {
            // Kept (and any matching record marked closed) for history and deduplication — never delivered.
            const kept = await persistBusiness({ nb: { ...l.nb, closed: true }, config, rights: adapter.capabilities.defaultRights, jobId: job.id, isDemo: job.isDemo, retentionDays: cfg.evidenceRetentionDays })
            await saveValidation(kept.businessId, a, now)
          }
          continue
        }
        // Only a confirmed closure closes a record.
        const nb: NormalizedBusiness = { ...l.nb, closed: false }
        const persisted = await persistBusiness({ nb, config, rights: adapter.capabilities.defaultRights, jobId: job.id, isDemo: job.isDemo, retentionDays: cfg.evidenceRetentionDays })
        await saveValidation(persisted.businessId, a, now)
        // A probable duplicate (queued for admin review, not merged) of a
        // business already in this campaign is not delivered a second time.
        if (persisted.reviewCandidateId && inJob.has(persisted.reviewCandidateId)) {
          s.duplicates++
          continue
        }
        if (await deliver(persisted.businessId, false, a) && persisted.reviewCandidateId) probableDuplicates.add(persisted.reviewCandidateId)
      }
      stats.delivered += s.delivered - before.delivered
      stats.duplicates += s.duplicates - before.duplicates
      stats.rejected += s.rejected - before.rejected

      const costVendor = page.usage.vendorReportedCost ?? computeVendorCost(config.costModel, page.usage)
      const costEgp = toEgp(costVendor, config.fxRateToEgp)
      stats.costEgp += costEgp
      s.spentEgp += costEgp
      await prisma.providerCostEvent.create({
        data: {
          providerKey: config.key, kind: "USAGE", searchJobId: job.id,
          requestCount: page.usage.requests, rawCount: page.usage.rawRecords,
          uniqueQualifiedCount: s.delivered - before.delivered, duplicateCount: s.duplicates - before.duplicates,
          unusableCount: s.rejected - before.rejected, cacheHits: cachedIds.length, detailCalls: page.usage.detailCalls,
          enrichmentCalls: page.usage.enrichmentCalls, retries, costVendor, currency: config.currency,
          fxRateToEgp: config.fxRateToEgp, costEgp, latencyMs, configVersion: config.configVersion,
          note: page.usage.vendorReportedCost != null ? "vendor-reported" : "formula estimate",
        },
      })
      await event(job.id, "PAGE", `دفعة جديدة: ${s.delivered - before.delivered} نتيجة جديدة`, {
        provider: config.key, raw: page.usage.rawRecords, delivered: s.delivered, duplicates: s.duplicates, rejected: s.rejected,
      })
      if (!page.nextCursor) break
      cursor = page.nextCursor
    }
  }

  await heartbeat(job, opts.workerId, s)
  const status = s.delivered >= job.requestedCount ? "COMPLETED" : s.delivered === 0 && s.errors.length > 0 && !s.budgetStop ? "FAILED" : "PARTIAL"
  const errorCode =
    status === "COMPLETED"
      ? null
      : s.budgetStop === "RATE_LIMITED"
        ? "PROVIDER_BUSY"
        : s.budgetStop === "POST_FILTER_CAP"
          ? "FILTERS_TOO_STRICT"
          : s.budgetStop
            ? "BUDGET_EXCEEDED"
            : s.errors.length
              ? "PROVIDER_ERROR"
              : "INSUFFICIENT_COVERAGE"
  const errorMessage =
    errorCode === "BUDGET_EXCEEDED" ? "وقفنا عند حد الميزانية — دي النتائج اللي اتجمعت لحد دلوقتي."
      : errorCode === "FILTERS_TOO_STRICT" ? `الفلاتر ضيقة: راجعنا ${s.sourceRecords} نشاط من المصدر وطابق منهم ${s.delivered} بس. اللي مااتستخدمش رجع لرصيدك.`
      : errorCode === "PROVIDER_BUSY" ? "مصدر البيانات مشغول دلوقتي — دي النتائج اللي اتجمعت، واللي مااتستخدمش رجع لرصيدك."
      : errorCode === "PROVIDER_ERROR" ? "مصدر البيانات واجه مشكلة. اللي مااتستخدمش رجع لرصيدك."
        : errorCode === "INSUFFICIENT_COVERAGE" ? "مفيش نتائج مطابقة كفاية لنوع النشاط ده في المنطقة دي حاليًا. الباقي رجع لرصيدك."
          : null
  return finalizeJob(job.id, status, { errorCode, errorMessage, metrics: metrics(s) })
}

function metrics(s: RunState) {
  return {
    exclusions: s.exclusions, lowerConfidence: s.lowerConfidence, reviewChecks: s.reviewChecks, websiteChecks: s.websiteChecks,
    normalized: s.normalized, rejections: s.rejections,
    raw: s.raw, delivered: s.delivered, duplicates: s.duplicates, rejected: s.rejected, filteredOut: s.filteredOut, sourceRecords: s.sourceRecords,
    cacheHits: s.cacheHits, spentEgp: s.spentEgp, perProvider: s.perProvider, errors: s.errors, budgetStop: s.budgetStop,
  }
}

interface PageLead {
  nb: NormalizedBusiness
  pref: number
  /** Rejected before validation (never delivered). */
  gate: "SUPPRESSED" | "FILTER" | "UNQUALIFIED" | null
  /** Why the gate rejected it (filter/qualification code). */
  reason?: string
  stored: StoredValidation | null
  a: LeadAssessment | null
}

const STORED_VALIDATION_SELECT = {
  operatingStatus: true, operatingStatusSource: true, operatingStatusAt: true, sourceRating: true, sourceReviewCount: true,
  latestReviewAt: true, reviewCheckedAt: true, reviewEvidenceSource: true, reviewCheckStatus: true,
  websiteCheckStatus: true, websiteCheckDetail: true, websiteCheckedAt: true,
} as const

/** Evidence already stored for the page's records (reused instead of re-checked). */
async function storedValidationFor(source: string, nbs: NormalizedBusiness[]): Promise<Map<string, StoredValidation>> {
  const ids = [...new Set(nbs.map((n) => n.externalId).filter((x): x is string => !!x))]
  if (!ids.length) return new Map()
  const rows = await prisma.businessExternalId.findMany({ where: { source, externalId: { in: ids } }, select: { externalId: true, businessId: true } })
  if (!rows.length) return new Map()
  const businesses = await prisma.business.findMany({ where: { id: { in: rows.map((r) => r.businessId) } }, select: { id: true, ...STORED_VALIDATION_SELECT } })
  const byId = new Map(businesses.map((b) => [b.id, b]))
  const out = new Map<string, StoredValidation>()
  for (const r of rows) {
    const b = byId.get(r.businessId)
    if (b) out.set(r.externalId, b)
  }
  return out
}

/** Requeue RUNNING jobs whose worker died (lock expired). */
export async function reapStaleJobs() {
  const now = new Date()
  const stale = await prisma.searchJob.findMany({ where: { status: "RUNNING", lockedUntil: { lt: now } }, select: { id: true, attempts: true }, take: 50 })
  for (const j of stale) {
    if (j.attempts >= MAX_ATTEMPTS) {
      const delivered = await prisma.searchResult.count({ where: { searchJobId: j.id } })
      await finalizeJob(j.id, delivered > 0 ? "PARTIAL" : "FAILED", { errorCode: "WORKER_TIMEOUT", errorMessage: "البحث وقف بشكل غير متوقع. اللي مااتستخدمش رجع لرصيدك." })
    } else {
      await prisma.searchJob.updateMany({ where: { id: j.id, status: "RUNNING", lockedUntil: { lt: now } }, data: { status: "QUEUED", lockedBy: null, lockedUntil: null } })
    }
  }
  return stale.length
}

/** Jobs to pick up when running without Redis or after a lost enqueue. */
export async function findQueuedJobIds(olderThanMs = 0, take = 10) {
  const rows = await prisma.searchJob.findMany({
    where: { status: "QUEUED", queuedAt: { lte: new Date(Date.now() - olderThanMs) } },
    orderBy: { queuedAt: "asc" },
    take,
    select: { id: true },
  })
  return rows.map((r) => r.id)
}
