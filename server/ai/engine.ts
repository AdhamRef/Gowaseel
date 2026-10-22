import type { Prisma, SearchJob } from "@prisma/client"
import { prisma, withTransaction, isUniqueViolation, type Tx } from "../db"
import { getConfig } from "../config/adminConfig"
import type { AiConfig } from "../config/defaults"
import { captureCredits, releaseCredits } from "../credits/wallet"
import { getCategory } from "../taxonomy/categories"
import { geoLabel } from "../taxonomy/geo"
import { notifyUser } from "../notify"
import { childLogger, logger } from "../logger"
import { AiError, aiCost, aiKeyConfigured, callOpportunityModel } from "./client"
import { mockInsight } from "./mock"
import { PROMPT_VERSION, SYSTEM_PROMPT, allowedUrls, buildUserMessage, estimateTokens, insightFingerprint, type LeadInput, type ProfileInput } from "./prompt"
import { researchBusiness } from "./research"
import { batchOutputSchema, checkGuardrails, leadInsightSchema, type LeadInsightOutput } from "./schema"

/**
 * AI phase of an AI_PROSPECTING campaign. Runs AFTER the scraping phase has
 * settled lead credits, so a failure here never re-runs scraping and never
 * touches lead charges. AI-insight / deep-research units were reserved at
 * campaign creation and are settled here exactly once: capture what was
 * delivered, release the rest.
 */

export const AI_LOCK_MS = 10 * 60_000
const TERMINAL_SEARCH = ["COMPLETED", "PARTIAL", "FAILED", "CANCELLED"] as const

export type AiPhaseStatus = "COMPLETED" | "PARTIAL" | "FAILED" | "SKIPPED"

/** Whether real (non-demo) AI campaigns can be created right now. */
export async function aiAvailability(cfg?: AiConfig) {
  const c = cfg ?? (await getConfig("ai"))
  if (!c.enabled) return { available: false, reason: "تحليلات الذكاء الاصطناعي متوقفة حاليًا من الإدارة." }
  if (!aiKeyConfigured()) return { available: false, reason: "تحليلات الذكاء الاصطناعي لسه مش متفعلة على المنصة." }
  return { available: true, reason: null }
}

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}
function startOfUtcMonth(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
}

async function spentSince(since: Date) {
  const agg = await prisma.aiUsageEvent.aggregate({ where: { createdAt: { gte: since } }, _sum: { costEgp: true } })
  return agg._sum.costEgp ?? 0
}

/** Budget gate before each call. 0 = no cap. */
export async function checkAiBudget(cfg: AiConfig, campaignSpentEgp: number, projectedEgp: number) {
  if (cfg.maxCostPerCampaignEgp > 0 && campaignSpentEgp + projectedEgp > cfg.maxCostPerCampaignEgp) return { allowed: false, reason: "CAMPAIGN_AI_BUDGET" }
  if (cfg.dailyBudgetEgp > 0 && (await spentSince(startOfUtcDay())) + projectedEgp > cfg.dailyBudgetEgp) return { allowed: false, reason: "DAILY_AI_BUDGET" }
  if (cfg.monthlyBudgetEgp > 0 && (await spentSince(startOfUtcMonth())) + projectedEgp > cfg.monthlyBudgetEgp) return { allowed: false, reason: "MONTHLY_AI_BUDGET" }
  return { allowed: true, reason: null }
}

async function event(jobId: string, type: string, message: string, data?: Record<string, unknown>) {
  await prisma.searchJobEvent.create({ data: { jobId, type, message, data: data as Prisma.InputJsonValue | undefined } })
}

/** Atomically claim a PENDING AI phase (or a RUNNING one whose lock expired). */
async function claimAiPhase(jobId: string): Promise<SearchJob | null> {
  const now = new Date()
  const res = await prisma.searchJob.updateMany({
    where: {
      id: jobId,
      status: { in: [...TERMINAL_SEARCH] },
      OR: [{ aiStatus: "PENDING" }, { aiStatus: "RUNNING", aiLockedUntil: { lt: now } }],
    },
    data: { aiStatus: "RUNNING", aiLockedUntil: new Date(now.getTime() + AI_LOCK_MS) },
  })
  if (res.count !== 1) return null
  const job = await prisma.searchJob.findUniqueOrThrow({ where: { id: jobId } })
  if (!job.aiStartedAt) await prisma.searchJob.update({ where: { id: jobId }, data: { aiStartedAt: now } })
  return job
}

export async function loadProfileInput(job: SearchJob): Promise<ProfileInput | null> {
  if (!job.businessProfileId) return null
  const p = await prisma.businessProfile.findUnique({ where: { id: job.businessProfileId } })
  if (!p || p.userId !== job.userId) return null
  return {
    businessName: p.businessName,
    industry: p.industry,
    description: p.description,
    services: p.services,
    offer: job.offerOverride?.trim() || p.mainOffer,
    idealCustomers: p.idealCustomers,
    notes: p.notes,
  }
}

type BusinessRow = Awaited<ReturnType<typeof prisma.business.findMany>>[number]

function toLeadInput(ref: string, b: BusinessRow, research: LeadInput["research"]): LeadInput {
  return {
    ref,
    name: b.displayName,
    category: getCategory(b.categoryKey)?.ar ?? b.rawCategories[0] ?? null,
    location: geoLabel({ governorateKey: b.governorateKey, cityKey: b.cityKey, districtKey: b.districtKey }) || null,
    address: b.address,
    website: b.website,
    socialLinks: b.socialLinks.slice(0, 5),
    hasPhone: b.phones.length > 0,
    hasEmail: b.emails.length > 0,
    source: b.primarySource,
    research,
  }
}

export interface AiPhaseOptions {
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
}

export async function processAiPhase(jobId: string, opts: AiPhaseOptions = {}) {
  const job = await claimAiPhase(jobId)
  if (!job) return { status: "SKIPPED_CLAIM" as const }
  const log = childLogger({ jobId, phase: "ai" })
  try {
    return await runAiPhase(job, opts)
  } catch (e) {
    log.error({ err: e instanceof Error ? e.message : e }, "AI phase crashed")
    const delivered = await prisma.opportunityInsight.count({ where: { searchJobId: jobId } })
    return finalizeAiPhase(jobId, delivered > 0 ? "PARTIAL" : "FAILED", "حصل خطأ أثناء تجهيز التحليلات. رصيد التحليلات اللي متسلمتش رجعلك.")
  }
}

async function runAiPhase(job: SearchJob, opts: AiPhaseOptions) {
  const log = childLogger({ jobId: job.id, phase: "ai" })
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  if (job.status === "FAILED" || job.status === "CANCELLED") {
    return finalizeAiPhase(job.id, "SKIPPED", job.status === "CANCELLED" ? "الحملة اتلغت — رصيد التحليلات رجعلك." : "مفيش نتائج اتسلمت — رصيد التحليلات رجعلك.")
  }
  const cfg = await getConfig("ai")
  const searchCfg = await getConfig("search")
  const profile = await loadProfileInput(job)
  if (!profile) return finalizeAiPhase(job.id, "FAILED", "ملف شركتك مش موجود — رصيد التحليلات رجعلك.")
  const useMock = job.isDemo && cfg.mockForDemo
  if (!useMock) {
    const avail = await aiAvailability(cfg)
    if (!avail.available) return finalizeAiPhase(job.id, "FAILED", `${avail.reason} النتائج محفوظة ورصيد التحليلات رجعلك.`)
  }

  const target = job.aiRequested ?? 0
  const results = await prisma.searchResult.findMany({
    where: { searchJobId: job.id },
    orderBy: { position: "asc" },
    take: target,
    include: { business: true },
  })
  if (!results.length) return finalizeAiPhase(job.id, "SKIPPED", "مفيش نتائج اتسلمت — رصيد التحليلات رجعلك.")
  const done = new Set((await prisma.opportunityInsight.findMany({ where: { searchJobId: job.id }, select: { businessId: true } })).map((r) => r.businessId))
  await event(job.id, "AI_STARTED", `بدأ تجهيز التحليلات لـ ${results.length} شركة`, { mock: useMock })

  // ---- Deep research (selective, quota-limited) ----
  const research = new Map<string, LeadInput["research"]>()
  const researchQuota = job.researchRequested ?? 0
  if (researchQuota > 0 && cfg.deepResearchEnabled && !job.isDemo) {
    let researched = job.researchDelivered ?? 0
    for (const r of results) {
      if (researched >= researchQuota) break
      if (!r.business.website || done.has(r.businessId)) continue
      const out = await researchBusiness(r.businessId, job.id, searchCfg.evidenceRetentionDays)
      if (out.researched) {
        researched++
        research.set(r.businessId, out.facts)
        await prisma.searchJob.update({ where: { id: job.id }, data: { researchDelivered: researched, aiLockedUntil: new Date(Date.now() + AI_LOCK_MS) } })
      }
    }
    await event(job.id, "AI_RESEARCH", `اتعمل بحث متعمق لـ ${researched} موقع`, { researched })
  }

  // Re-read businesses (research may have added emails/socials).
  const pending = results.filter((r) => !done.has(r.businessId))
  const fresh = new Map((await prisma.business.findMany({ where: { id: { in: pending.map((r) => r.businessId) } } })).map((b) => [b.id, b]))

  let spent = job.aiCostEgp ?? 0
  let delivered = done.size
  let failures = 0
  let stopReason: string | null = null

  for (let i = 0; i < pending.length && !stopReason; i += cfg.batchSize) {
    const slice = pending.slice(i, i + cfg.batchSize)
    const leads: { lead: LeadInput; businessId: string; fingerprint: string }[] = slice.flatMap((r, k) => {
      const b = fresh.get(r.businessId)
      if (!b) return []
      const lead = toLeadInput(`L${k + 1}`, b, research.get(b.id) ?? [])
      return [{ lead, businessId: b.id, fingerprint: insightFingerprint(job.userId, useMock ? "mock" : cfg.model, profile, lead) }]
    })

    // 1) Cache: same customer + same offer + same business facts.
    const cached = await prisma.opportunityInsight.findMany({
      where: { userId: job.userId, fingerprint: { in: leads.map((l) => l.fingerprint) }, isMock: useMock },
      orderBy: { generatedAt: "desc" },
    })
    const toCall: typeof leads = []
    for (const l of leads) {
      const hit = cached.find((c) => c.fingerprint === l.fingerprint)
      if (hit) {
        if (await saveInsight(job, l.businessId, l.fingerprint, hit, { model: hit.model, isMock: hit.isMock, fromCache: true })) delivered++
      } else toCall.push(l)
    }
    if (!toCall.length) continue

    // 2) Mock (demo only).
    if (useMock) {
      for (const l of toCall) {
        if (await saveInsight(job, l.businessId, l.fingerprint, mockInsight(profile, l.lead), { model: "mock", isMock: true, fromCache: false })) delivered++
      }
      await prisma.aiUsageEvent.create({ data: { searchJobId: job.id, userId: job.userId, feature: "OPPORTUNITY_BATCH", model: "mock", batchSize: toCall.length, success: true, isMock: true } })
      await heartbeat(job.id, delivered, spent)
      continue
    }

    // 3) Real call(s): batch first, then single-lead retry for failed leads.
    const outcome = await analyzeBatch(job, cfg, profile, toCall, sleep, () => spent, (c) => (spent += c), opts.fetchImpl)
    if (outcome.stop) stopReason = outcome.stop
    let retry = outcome.failed
    if (retry.length && !stopReason && toCall.length > 1) {
      const singles: typeof toCall = []
      for (const l of retry) {
        const one = await analyzeBatch(job, cfg, profile, [{ ...l, lead: { ...l.lead, ref: "L1" } }], sleep, () => spent, (c) => (spent += c), opts.fetchImpl)
        delivered += one.delivered
        if (one.failed.length) singles.push(l)
        if (one.stop) {
          stopReason = one.stop
          break
        }
      }
      retry = singles
    }
    delivered += outcome.delivered
    failures += retry.length
    await heartbeat(job.id, delivered, spent)
  }

  const total = results.length
  const status: AiPhaseStatus = delivered >= total ? "COMPLETED" : delivered > 0 ? "PARTIAL" : "FAILED"
  const message =
    status === "COMPLETED" ? null
      : stopReason?.endsWith("_BUDGET") ? "وقفنا عند حد ميزانية الذكاء الاصطناعي. رصيد التحليلات اللي متسلمتش رجعلك."
        : stopReason ? "خدمة الذكاء الاصطناعي مش متاحة دلوقتي. النتائج محفوظة ورصيد التحليلات اللي متسلمتش رجعلك."
          : `اتجهز ${delivered} من ${total} تحليل. الباقي رجع لرصيدك.`
  log.info({ delivered, total, failures, stopReason, spentEgp: spent }, "AI phase done")
  return finalizeAiPhase(job.id, status, message)
}

async function heartbeat(jobId: string, delivered: number, spent: number) {
  await prisma.searchJob.update({
    where: { id: jobId },
    data: { aiDelivered: delivered, aiCostEgp: spent, aiLockedUntil: new Date(Date.now() + AI_LOCK_MS) },
  })
}

type LeadJob = { lead: LeadInput; businessId: string; fingerprint: string }

/**
 * One API call for a set of leads. Validates the response, maps leadRefs back,
 * applies guardrails, saves valid insights, and reports which leads failed.
 */
async function analyzeBatch(
  job: SearchJob, cfg: AiConfig, profile: ProfileInput, leads: LeadJob[],
  sleep: (ms: number) => Promise<void>, getSpent: () => number, addSpent: (egp: number) => void, fetchImpl?: typeof fetch,
): Promise<{ delivered: number; failed: LeadJob[]; stop: string | null }> {
  const user = buildUserMessage(profile, leads.map((l) => l.lead))
  const maxOut = cfg.maxOutputTokensPerLead * leads.length
  const projected = aiCost(cfg, estimateTokens(SYSTEM_PROMPT + user), maxOut).egp
  const budget = await checkAiBudget(cfg, getSpent(), projected)
  if (!budget.allowed) {
    await event(job.id, "AI_BUDGET_STOP", "وصلنا لحد ميزانية الذكاء الاصطناعي — وقفنا عشان منصرفش أكتر", { reason: budget.reason })
    return { delivered: 0, failed: leads, stop: budget.reason }
  }

  let attempt = 0
  for (;;) {
    try {
      const r = await callOpportunityModel({ cfg, system: SYSTEM_PROMPT, user, maxOutputTokens: maxOut, fetchImpl })
      const cost = aiCost(cfg, r.inputTokens, r.outputTokens)
      addSpent(cost.egp)
      const parsed = batchOutputSchema.safeParse(r.json)
      const byRef = new Map<string, LeadInsightOutput>()
      if (parsed.success) {
        for (const o of parsed.data.leads) if (!byRef.has(o.leadRef)) byRef.set(o.leadRef, o)
      } else if (r.json && typeof r.json === "object" && Array.isArray((r.json as { leads?: unknown }).leads)) {
        // Salvage individually valid entries from a partly invalid batch.
        for (const raw of (r.json as { leads: unknown[] }).leads) {
          const one = leadInsightSchema.safeParse(raw)
          if (one.success && !byRef.has(one.data.leadRef)) byRef.set(one.data.leadRef, one.data)
        }
      }
      let delivered = 0
      const failed: LeadJob[] = []
      const violations: string[] = []
      for (const l of leads) {
        const out = byRef.get(l.lead.ref)
        if (!out) {
          failed.push(l)
          continue
        }
        const g = checkGuardrails(out, { allowedUrls: allowedUrls(l.lead), researched: l.lead.research.length > 0 })
        if (!g.ok) {
          violations.push(...g.violations)
          failed.push(l)
          continue
        }
        if (await saveInsight(job, l.businessId, l.fingerprint, g.sanitized, { model: r.model, isMock: false, fromCache: false })) delivered++
      }
      await prisma.aiUsageEvent.create({
        data: {
          searchJobId: job.id, userId: job.userId, feature: leads.length > 1 ? "OPPORTUNITY_BATCH" : "OPPORTUNITY_SINGLE",
          model: r.model, batchSize: leads.length, inputTokens: r.inputTokens, outputTokens: r.outputTokens,
          costUsd: cost.usd, costEgp: cost.egp, latencyMs: r.latencyMs, success: failed.length === 0,
          errorCode: failed.length ? (violations.length ? "GUARDRAIL" : "SCHEMA") : null,
        },
      })
      if (violations.length) logger.warn({ jobId: job.id, violations: [...new Set(violations)] }, "AI output failed guardrails")
      return { delivered, failed, stop: null }
    } catch (e) {
      const err = e instanceof AiError ? e : new AiError("NETWORK", e instanceof Error ? e.message : "error")
      const tokens = e as { inputTokens?: number; outputTokens?: number }
      const cost = aiCost(cfg, tokens.inputTokens ?? 0, tokens.outputTokens ?? 0)
      if (cost.egp) addSpent(cost.egp)
      await prisma.aiUsageEvent.create({
        data: {
          searchJobId: job.id, userId: job.userId, feature: leads.length > 1 ? "OPPORTUNITY_BATCH" : "OPPORTUNITY_SINGLE",
          model: cfg.model, batchSize: leads.length, inputTokens: tokens.inputTokens ?? 0, outputTokens: tokens.outputTokens ?? 0,
          costUsd: cost.usd, costEgp: cost.egp, success: false, errorCode: err.kind,
        },
      })
      if (err.retryable && attempt < cfg.retryCount) {
        attempt++
        await sleep(Math.random() * Math.min(15_000, 1000 * 2 ** attempt))
        continue
      }
      if (err.fatal || err.retryable) {
        await event(job.id, "AI_ERROR", "خدمة الذكاء الاصطناعي رجّعت خطأ", { kind: err.kind })
        return { delivered: 0, failed: leads, stop: err.kind }
      }
      // BAD_OUTPUT / REFUSAL: let the caller retry leads individually.
      return { delivered: 0, failed: leads, stop: null }
    }
  }
}

/** Insert one insight (idempotent per campaign + business). */
async function saveInsight(
  job: SearchJob, businessId: string, fingerprint: string,
  out: Pick<LeadInsightOutput, "opportunityAngle" | "relevanceReason" | "suggestedService" | "conversationAngle" | "whatsappMessage" | "emailSubject" | "emailOpening" | "limitations" | "insufficientEvidence"> & { evidence: unknown },
  meta: { model: string; isMock: boolean; fromCache: boolean },
) {
  try {
    await prisma.opportunityInsight.create({
      data: {
        searchJobId: job.id, userId: job.userId, businessId, businessProfileId: job.businessProfileId, fingerprint,
        opportunityAngle: out.opportunityAngle, relevanceReason: out.relevanceReason, suggestedService: out.suggestedService,
        conversationAngle: out.conversationAngle, whatsappMessage: out.whatsappMessage, emailSubject: out.emailSubject,
        emailOpening: out.emailOpening, evidence: out.evidence as Prisma.InputJsonValue, limitations: out.limitations,
        insufficientEvidence: out.insufficientEvidence, model: meta.model, promptVersion: PROMPT_VERSION,
        isMock: meta.isMock, fromCache: meta.fromCache,
      },
    })
    return true
  } catch (e) {
    if (isUniqueViolation(e)) return false
    throw e
  }
}

/**
 * Terminal AI transition + unit settlement, exactly once. AI units charged =
 * insights delivered (never above reserved); research units charged = sites
 * actually researched. Everything else is released.
 */
export async function finalizeAiPhase(jobId: string, status: AiPhaseStatus, message: string | null) {
  const result = await withTransaction(async (tx: Tx) => {
    const job = await tx.searchJob.findUniqueOrThrow({ where: { id: jobId } })
    if (!job.aiStatus || !["PENDING", "RUNNING"].includes(job.aiStatus)) return { job, settled: false }
    const delivered = await tx.opportunityInsight.count({ where: { searchJobId: jobId } })
    const aiReserved = job.aiReserved ?? 0
    const aiCharge = Math.min(delivered, aiReserved)
    const aiRelease = aiReserved - aiCharge
    const researchReserved = job.researchReserved ?? 0
    const researchCharge = Math.min(job.researchDelivered ?? 0, researchReserved)
    const researchRelease = researchReserved - researchCharge
    const moved = await tx.searchJob.updateMany({
      where: { id: jobId, aiStatus: job.aiStatus },
      data: {
        aiStatus: status, aiDelivered: delivered, aiCharged: aiCharge, aiReleased: aiRelease,
        researchCharged: researchCharge, researchReleased: researchRelease,
        aiErrorMessage: message, aiFinishedAt: new Date(), aiLockedUntil: null,
      },
    })
    if (moved.count !== 1) return { job, settled: false }
    const u = { userId: job.userId, jobId }
    if (aiCharge > 0) await captureCredits({ ...u, unit: "AI_INSIGHT", amount: aiCharge }, tx)
    if (aiRelease > 0) await releaseCredits({ ...u, unit: "AI_INSIGHT", amount: aiRelease }, tx)
    if (researchCharge > 0) await captureCredits({ ...u, unit: "DEEP_RESEARCH", amount: researchCharge }, tx)
    if (researchRelease > 0) await releaseCredits({ ...u, unit: "DEEP_RESEARCH", amount: researchRelease }, tx)
    await tx.searchJobEvent.create({
      data: {
        jobId, type: `AI_${status}`,
        message: `التحليلات: اتسلم ${delivered}، اتخصم ${aiCharge} ورجع ${aiRelease}${researchReserved ? ` · بحث متعمق: اتخصم ${researchCharge} ورجع ${researchRelease}` : ""}`,
        data: { delivered, aiCharge, aiRelease, researchCharge, researchRelease },
      },
    })
    return { job: await tx.searchJob.findUniqueOrThrow({ where: { id: jobId } }), settled: true }
  })
  if (result.settled && status !== "SKIPPED") {
    const j = result.job
    await notifyUser({
      userId: j.userId,
      type: `AI_${status}`,
      title: status === "FAILED" ? "تحليلات الحملة متجهزتش" : "تحليلات الحملة جاهزة",
      body: `اتجهز ${j.aiDelivered ?? 0} تحليل ورسالة تواصل.${j.aiReleased ? ` رجعلك ${j.aiReleased} من رصيد التحليلات.` : ""}`,
      link: `/dashboard/results/${j.id}`,
    }).catch((e) => logger.warn({ err: e }, "notify failed"))
  }
  return result.job
}

/** AI phases ready to run (search settled) or whose worker died. */
export async function findPendingAiJobIds(take = 10) {
  const now = new Date()
  const rows = await prisma.searchJob.findMany({
    where: {
      status: { in: [...TERMINAL_SEARCH] },
      OR: [{ aiStatus: "PENDING" }, { aiStatus: "RUNNING", aiLockedUntil: { lt: now } }],
    },
    orderBy: { finishedAt: "asc" },
    take,
    select: { id: true },
  })
  return rows.map((r) => r.id)
}
