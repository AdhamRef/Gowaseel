import type { Prisma, SearchJob } from "@prisma/client"
import { prisma, isUniqueViolation } from "../db"
import { getConfig } from "../config/adminConfig"
import type { SearchConfig } from "../config/defaults"
import { getAdapter } from "../providers/registry"
import { computeVendorCost, estimatePageCostEgp, toEgp } from "../providers/cost"
import { checkBudget } from "../providers/budget"
import { isFreeMode, quotaDecision, quotaUsage, recordsRemaining } from "../providers/freeTier"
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

export const LOCK_MS = 5 * 60_000
const MAX_ATTEMPTS = 3
const MAX_PAGES_PER_PROVIDER = 50

export interface ProcessOptions {
  workerId: string
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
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
  perProvider: Record<string, { raw: number; delivered: number; duplicates: number; rejected: number; costEgp: number; calls: number; errors: number }>
}

async function event(jobId: string, type: string, message: string, data?: Record<string, unknown>) {
  await prisma.searchJobEvent.create({ data: { jobId, type, message, data: data as Prisma.InputJsonValue | undefined } })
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

async function callWithRetry(
  fn: () => Promise<ProviderPage>,
  retries: number,
  sleep: (ms: number) => Promise<void>,
): Promise<{ page: ProviderPage; retries: number }> {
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
  const chargePerRecord = snapshot.pricing.charging ? snapshot.pricing.creditsPerRecord : 0
  const visibility = job.mode === "PREVIEW" ? "PREVIEW" : "UNLOCKED"

  const existing = await prisma.searchResult.findMany({ where: { searchJobId: job.id }, select: { businessId: true, position: true } })
  const inJob = new Set(existing.map((r) => r.businessId))
  // Review candidates of businesses delivered in this run (probable duplicates).
  const probableDuplicates = new Set<string>()
  let position = existing.reduce((m, r) => Math.max(m, r.position), 0)
  const s: RunState = {
    delivered: existing.length, raw: job.rawCount, duplicates: job.duplicateCount, rejected: job.rejectedCount,
    cacheHits: job.cacheHits, spentEgp: job.costActualEgp, errors: [], budgetStop: null, perProvider: {},
  }
  const remaining = () => job.requestedCount - s.delivered

  /** Deliver one business id into the job if unique for this job and user. */
  const deliver = async (businessId: string, fromCache: boolean) => {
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
    // Publish the count per row so the live header keeps pace with the table
    // (a slow provider page can take many seconds to finish).
    await heartbeat(job, opts.workerId, s)
    if (cfg.enrichmentEnabled && !job.isDemo) await enrichBusinessWebsite(businessId, job.id, cfg.evidenceRetentionDays)
    return true
  }

  await event(job.id, "STARTED", "بدأ البحث", { attempt: job.attempts, providers: snapshot.chain.map((c) => c.key) })

  for (const config of snapshot.chain) {
    if (remaining() <= 0) break
    const adapter = getAdapter(config.adapterKey)
    const stats = (s.perProvider[config.key] = { raw: 0, delivered: 0, duplicates: 0, rejected: 0, costEgp: 0, calls: 0, errors: 0 })
    if (!adapter) {
      await event(job.id, "PROVIDER_SKIPPED", `المصدر ${config.name} غير مثبت`, { provider: config.key })
      continue
    }
    // An admin may have disabled the provider after this job was queued.
    const live = await prisma.sourceProvider.findUnique({ where: { key: config.key }, select: { enabled: true } })
    if (live && !live.enabled) {
      await event(job.id, "PROVIDER_SKIPPED", `المصدر ${config.name} اتوقف من الإدارة`, { provider: config.key })
      continue
    }
    if (await isCircuitOpen(config.key)) {
      await event(job.id, "PROVIDER_SKIPPED", `المصدر ${config.name} متوقف مؤقتًا بسبب أخطاء متكررة`, { provider: config.key })
      continue
    }
    let cursor: string | null = null
    for (let pageNo = 0; pageNo < MAX_PAGES_PER_PROVIDER && remaining() > 0; pageNo++) {
      if (await cancelRequested(job.id)) {
        await event(job.id, "CANCELLING", "اتطلب إلغاء — بنقفل البحث")
        return finalizeJob(job.id, "CANCELLED", { errorCode: "CANCELLED_BY_USER", metrics: metrics(s) })
      }
      await heartbeat(job, opts.workerId, s)
      // Over-fetch a little: some rows will be duplicates/unqualified.
      let limit = Math.max(1, Math.min(config.maxRecordsPerRequest, adapter.capabilities.maxPageSize, Math.ceil(remaining() * 1.5) + 2))
      // Free mode: stay inside the vendor's free allowance — never spend money.
      if (isFreeMode(adapter, config.costModel, config.fxRateToEgp, limit)) {
        const usage = await quotaUsage(adapter, config.key)
        const used = { today: usage.usedToday, month: usage.usedMonth }
        const left = recordsRemaining(usage.quota, used)
        if (left !== null) limit = Math.min(limit, left)
        const q = quotaDecision(usage.quota, adapter.capabilities.pricing.model, used, { requests: 1, records: limit })
        if (limit <= 0 || !q.allowed) {
          s.budgetStop = q.reason ?? "FREE_QUOTA_EXHAUSTED"
          await event(job.id, "FREE_QUOTA_STOP", `خلص الحد المجاني للمصدر ${config.name} — هنكمّل بالمصدر التالي لو متاح`, { provider: config.key, reason: s.budgetStop })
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
        for (let wait = 0; wait < 12; wait++) {
          const rl = await consumeRateLimit(`provider:${config.key}`, config.rateLimitPerMinute, 60)
          if (rl.allowed) break
          await sleep(Math.min(5000, Math.max(250, rl.resetAt.getTime() - Date.now())))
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
            { config, signal: controller.signal, fetchImpl: opts.fetchImpl ?? fetch, getSecret: (k) => process.env[k] },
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
          data: { providerKey: config.key, kind: "USAGE", searchJobId: job.id, errorCount: 1, currency: config.currency, fxRateToEgp: config.fxRateToEgp, configVersion: config.configVersion, note: message.slice(0, 200) },
        })
        await event(job.id, "PROVIDER_ERROR", `المصدر ${config.name} رجّع خطأ — هنجرب البديل لو متاح`, { provider: config.key, kind: e instanceof ProviderError ? e.kind : "UNKNOWN" })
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
          const q = qualify(b, rules)
          if (!q.qualified) {
            s.rejected++
            continue
          }
          if (await deliver(b.id, true)) s.cacheHits++
        }
      }

      const normalized = page.items.map((raw) => normalizeRaw(raw, query, { isDemo: config.isDemo }))
      const suppressed = await findSuppressed(normalized.map((n) => ({ phones: n.phones, domain: n.domain, emails: n.emails })))
      for (let i = 0; i < normalized.length; i++) {
        if (remaining() <= 0) break // early stop: don't persist beyond what's needed
        const nb = normalized[i]
        s.raw++
        stats.raw++
        if (suppressed.has(i)) {
          s.rejected++
          continue
        }
        const q = qualify({ ...nb, governorateKey: nb.geo.governorateKey }, { ...rules, providerRequiredFields: config.requiredFields })
        if (!q.qualified) {
          s.rejected++
          continue
        }
        const persisted = await persistBusiness({ nb, config, rights: adapter.capabilities.defaultRights, jobId: job.id, isDemo: job.isDemo, retentionDays: cfg.evidenceRetentionDays })
        // A probable duplicate (queued for admin review, not merged) of a
        // business already in this campaign is not delivered a second time.
        if (persisted.reviewCandidateId && inJob.has(persisted.reviewCandidateId)) {
          s.duplicates++
          continue
        }
        if (await deliver(persisted.businessId, false) && persisted.reviewCandidateId) probableDuplicates.add(persisted.reviewCandidateId)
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
      await event(job.id, "PAGE", `دفعة من ${config.name}: ${s.delivered - before.delivered} نتيجة جديدة`, {
        provider: config.key, raw: page.usage.rawRecords, delivered: s.delivered, duplicates: s.duplicates, rejected: s.rejected,
      })
      if (!page.nextCursor) break
      cursor = page.nextCursor
    }
  }

  await heartbeat(job, opts.workerId, s)
  const status = s.delivered >= job.requestedCount ? "COMPLETED" : s.delivered === 0 && s.errors.length > 0 && !s.budgetStop ? "FAILED" : "PARTIAL"
  const errorCode = status === "COMPLETED" ? null : s.budgetStop ? "BUDGET_EXCEEDED" : s.errors.length ? "PROVIDER_ERROR" : "INSUFFICIENT_COVERAGE"
  const errorMessage =
    errorCode === "BUDGET_EXCEEDED" ? "وقفنا عند حد الميزانية — دي النتائج اللي اتجمعت لحد دلوقتي."
      : errorCode === "PROVIDER_ERROR" ? "مصدر البيانات واجه مشكلة. الكريدت غير المستخدم رجع لرصيدك."
        : errorCode === "INSUFFICIENT_COVERAGE" ? "مفيش نتائج مؤهلة كفاية لنوع النشاط ده في المنطقة دي حاليًا. الباقي رجع لرصيدك."
          : null
  return finalizeJob(job.id, status, { errorCode, errorMessage, metrics: metrics(s) })
}

function metrics(s: RunState) {
  return { raw: s.raw, delivered: s.delivered, duplicates: s.duplicates, rejected: s.rejected, cacheHits: s.cacheHits, spentEgp: s.spentEgp, perProvider: s.perProvider, errors: s.errors, budgetStop: s.budgetStop }
}

/** Requeue RUNNING jobs whose worker died (lock expired). */
export async function reapStaleJobs() {
  const now = new Date()
  const stale = await prisma.searchJob.findMany({ where: { status: "RUNNING", lockedUntil: { lt: now } }, select: { id: true, attempts: true }, take: 50 })
  for (const j of stale) {
    if (j.attempts >= MAX_ATTEMPTS) {
      const delivered = await prisma.searchResult.count({ where: { searchJobId: j.id } })
      await finalizeJob(j.id, delivered > 0 ? "PARTIAL" : "FAILED", { errorCode: "WORKER_TIMEOUT", errorMessage: "البحث وقف بشكل غير متوقع. الكريدت غير المستخدم رجع." })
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
