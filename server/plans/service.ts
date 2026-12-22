import { createHash, randomBytes } from "crypto"
import type { AudiencePlan, Prisma } from "@prisma/client"
import { prisma } from "../db"
import { AppError } from "../errors"
import { logger } from "../logger"
import { getConfig } from "../config/adminConfig"
import type { AudienceConfig } from "../config/defaults"
import { hashIp } from "../audit"
import { consumeRateLimit } from "../ratelimit"
import { AiError, aiKeyConfigured } from "../ai/client"
import { checkAiBudget } from "../ai/engine"
import { estimateTokens } from "../ai/prompt"
import { compilePlan } from "./compile"
import { activeFilterSupport } from "./source"
import { PLAN_PROMPT_VERSION, callPlanModel, candidateCategories, clarificationFor, planTextViolations, type ClarificationKind } from "./ai"
import { catalogPackage } from "../payments/plans"
import { trackServer } from "../analytics/ingest"
import { estimateCoverage, scopeOf, type CoverageEstimate } from "./coverage"
import { areaLabel, categoryChips, criteriaLabels, fallbackConfig, fallbackPresentation, toPublicPlan, type PublicPlan } from "./presentation"
import { PLAN_SCHEMA_VERSION, normalizeInputs, planConfigSchema, planFingerprint, planPresentationSchema, planInputsSchema, type Objective, type PlanConfig, type PlanInputs, type PlanPresentation } from "./schema"

/**
 * Audience plan lifecycle. Reopening, editing, pricing and checkout never
 * call the AI; only `generatePlan` may, at most once per genuinely new set of
 * answers (plus a few deliberate regenerations), and always through the
 * lock → cache → quota → budget → model → guardrails chain.
 */

/** Who is asking: a signed-in user, or an anonymous visitor holding the httpOnly plan cookie. */
export interface PlanViewer {
  userId: string | null
  /** sha256 of the anonymous visitor's token (never the token itself). */
  anonHash: string | null
  ip: string | null
}

export const ANON_PLAN_COOKIE = "gw_plan"
const LOCK_MS = 60_000
const EDITABLE = ["DRAFT", "READY", "FAILED"] as const
const LOCKED_AFTER_PURCHASE = ["PAYMENT_PENDING", "PAID", "GENERATING", "COMPLETED"] as const

export const newAnonToken = () => randomBytes(24).toString("base64url")
export const hashAnonToken = (token: string) => createHash("sha256").update(`plan:${token}`).digest("hex")

const log = logger.child({ module: "plans" })

function ownerWhere(v: PlanViewer): Prisma.AudiencePlanWhereInput {
  if (v.userId) return { userId: v.userId }
  if (v.anonHash) return { anonTokenHash: v.anonHash, OR: [{ userId: null }, { userId: { isSet: false } }] }
  throw new AppError("UNAUTHENTICATED", "ابدأ خطتك الأول")
}

async function loadOwned(v: PlanViewer, id: string): Promise<AudiencePlan> {
  if (!/^[a-f0-9]{24}$/.test(id)) throw new AppError("NOT_FOUND", "الخطة مش موجودة")
  const plan = await prisma.audiencePlan.findFirst({ where: { id, ...ownerWhere(v) } })
  if (!plan) throw new AppError("NOT_FOUND", "الخطة مش موجودة")
  return plan
}

function canRegenerate(plan: Pick<AudiencePlan, "status" | "generations">, cfg: AudienceConfig) {
  return (plan.status === "READY" || plan.status === "FAILED") && plan.generations <= cfg.maxRegenerationsPerPlan
}

async function publicOf(plan: AudiencePlan): Promise<PublicPlan> {
  return toPublicPlan(plan, { canRegenerate: canRegenerate(plan, await getConfig("audience")) })
}

// ------------------------------ Drafts ------------------------------

export async function createPlan(v: PlanViewer, raw: unknown): Promise<PublicPlan> {
  const inputs = normalizeInputs(raw)
  ownerWhere(v)
  const cfg = await getConfig("audience")
  if (v.userId) {
    const count = await prisma.audiencePlan.count({ where: { userId: v.userId, status: { not: "CANCELED" } } })
    if (count >= cfg.maxPlansPerUser) throw new AppError("LIMIT_REACHED", "وصلت للحد الأقصى من الخطط المحفوظة. امسح خطة قديمة الأول.")
  }
  const plan = await prisma.audiencePlan.create({
    data: { userId: v.userId, anonTokenHash: v.userId ? null : v.anonHash, inputs: inputs as unknown as Prisma.InputJsonValue, status: "DRAFT", schemaVersion: PLAN_SCHEMA_VERSION },
  })
  return publicOf(plan)
}

/** Edit answers. A purchased plan is never changed (create a new one instead). */
export async function updatePlanInputs(v: PlanViewer, id: string, raw: unknown): Promise<PublicPlan> {
  const plan = await loadOwned(v, id)
  if (!(EDITABLE as readonly string[]).includes(plan.status)) throw new AppError("CONFLICT", "الخطة دي اتدفعت بالفعل — اعمل خطة جديدة لو عايز تغيّر.")
  const inputs = normalizeInputs(raw)
  const updated = await prisma.audiencePlan.update({
    where: { id: plan.id },
    data: { inputs: inputs as unknown as Prisma.InputJsonValue, status: "DRAFT", lockedUntil: null },
  })
  return publicOf(updated)
}

export async function getPlan(v: PlanViewer, id: string): Promise<PublicPlan> {
  return publicOf(await loadOwned(v, id))
}

export async function listPlans(userId: string): Promise<PublicPlan[]> {
  const cfg = await getConfig("audience")
  const rows = await prisma.audiencePlan.findMany({ where: { userId, status: { not: "CANCELED" } }, orderBy: { updatedAt: "desc" }, take: cfg.maxPlansPerUser })
  return rows.map((p) => toPublicPlan(p, { canRegenerate: canRegenerate(p, cfg) }))
}

/** After login/signup: anonymous plans held by this browser become the user's. */
export async function claimPlans(userId: string, anonHash: string | null): Promise<number> {
  if (!anonHash) return 0
  const res = await prisma.audiencePlan.updateMany({
    where: { anonTokenHash: anonHash, OR: [{ userId: null }, { userId: { isSet: false } }] },
    data: { userId, anonTokenHash: null },
  })
  return res.count
}

// ------------------------------ Generation ------------------------------

interface Produced {
  config: PlanConfig
  presentation: PlanPresentation
  source: "AI" | "FALLBACK" | "CACHE"
  fingerprint: string
  aiUsageEventId: string | null
}

/** AI wording kept in the shared cache: identical answers only, no identity, no ownership. */
interface CachedAiPart {
  headline: string
  summary: string
  reasons: string[]
  openingMessage: string
  clarification: ClarificationKind
}

function presentationOf(inputs: PlanInputs, config: PlanConfig, criteria: Parameters<typeof criteriaLabels>[0], ai: CachedAiPart | null): PlanPresentation {
  if (!ai) return fallbackPresentation(inputs, config, criteria)
  const area = areaLabel(inputs)
  const chips = categoryChips(config.categoryKeys)
  const parsed = planPresentationSchema.safeParse({
    headline: ai.headline,
    summary: ai.summary,
    reasons: ai.reasons.slice(0, 3),
    openingMessage: ai.openingMessage,
    criteria: criteriaLabels(criteria, area, chips.length > 0),
    categories: chips,
    area,
    clarification: clarificationFor(ai.clarification, inputs.objective),
  })
  return parsed.success ? parsed.data : fallbackPresentation(inputs, config, criteria)
}

async function logUsage(data: { userId: string | null; model: string; inputTokens?: number; outputTokens?: number; costUsd?: number; costEgp?: number; latencyMs?: number; success: boolean; errorCode?: string | null; cached?: boolean }) {
  try {
    const ev = await prisma.aiUsageEvent.create({
      data: {
        feature: "AUDIENCE_PLAN", userId: data.userId, model: data.model, batchSize: 1,
        inputTokens: data.inputTokens ?? 0, outputTokens: data.outputTokens ?? 0, costUsd: data.costUsd ?? 0, costEgp: data.costEgp ?? 0,
        latencyMs: data.latencyMs ?? null, success: data.success, errorCode: data.errorCode ?? null, cached: data.cached ?? false,
      },
    })
    return ev.id
  } catch (e) {
    log.warn({ err: e instanceof Error ? e.message : e }, "ai usage not logged")
    return null
  }
}

const usd = (cfg: AudienceConfig, inTok: number, outTok: number) => (inTok / 1e6) * cfg.inputPricePer1MUsd + (outTok / 1e6) * cfg.outputPricePer1MUsd

async function produce(inputs: PlanInputs, v: PlanViewer, opts: { fetchImpl?: typeof fetch; regenerate: boolean }): Promise<Produced> {
  const [ai, audience, support] = await Promise.all([getConfig("ai"), getConfig("audience"), activeFilterSupport()])
  const aiOn = ai.enabled && audience.aiEnabled && aiKeyConfigured()
  const fingerprint = planFingerprint(inputs, PLAN_PROMPT_VERSION, aiOn ? audience.model : "deterministic")
  const compile = (config: unknown) => compilePlan(inputs, config, { requestedCount: 1, support })
  const finish = (config: PlanConfig, aiPart: CachedAiPart | null, source: Produced["source"], aiUsageEventId: string | null): Produced => {
    const compiled = compile(config)
    // Store the compiled (allowlisted) targeting, not the raw proposal.
    const effective: PlanConfig = { categoryKeys: compiled.request.categoryKeys ?? (compiled.request.categoryKey ? [compiled.request.categoryKey] : []), searchTerms: compiled.request.searchTerms ?? [], objective: inputs.objective }
    return { config: effective, presentation: presentationOf(inputs, effective, compiled.criteria, aiPart), source, fingerprint, aiUsageEventId }
  }
  const fallback = () => finish(fallbackConfig(inputs), null, "FALLBACK", null)
  if (!aiOn) return fallback()

  // 1) Shared cache (identical answers + prompt + model). A deliberate regeneration skips it.
  if (!opts.regenerate) {
    const hit = await prisma.audienceConfigCache.findUnique({ where: { fingerprint } }).catch(() => null)
    const cfgOk = hit && hit.expiresAt > new Date() ? planConfigSchema.safeParse(hit.config) : null
    if (hit && cfgOk?.success) {
      await prisma.audienceConfigCache.update({ where: { id: hit.id }, data: { hits: { increment: 1 } } }).catch(() => {})
      const usageId = await logUsage({ userId: v.userId, model: audience.model, success: true, cached: true })
      return finish(cfgOk.data, (hit.presentation as unknown as CachedAiPart | null) ?? null, "CACHE", usageId)
    }
  }

  // 2) Quotas (per user, or per hashed IP for anonymous visitors). Over quota = free deterministic plan.
  const quotaKey = v.userId ? `plan-ai:u:${v.userId}` : `plan-ai:ip:${hashIp(v.ip ?? "unknown")}`
  const quota = await consumeRateLimit(quotaKey, v.userId ? audience.maxGenerationsPerUserPerDay : audience.maxGenerationsPerIpPerDay, 86_400)
  if (!quota.allowed) return fallback()

  // 3) Global AI budget (daily / monthly caps of the "ai" config).
  const candidates = candidateCategories(inputs)
  if (!candidates.length) return fallback()
  const projectedUsd = usd(audience, estimateTokens(JSON.stringify(inputs)) + 900, audience.maxOutputTokens)
  const budget = await checkAiBudget(ai, 0, projectedUsd * ai.usdToEgp)
  if (!budget.allowed) return fallback()

  // 4) The one model call.
  try {
    const r = await callPlanModel({ ai, audience, inputs, candidates, fetchImpl: opts.fetchImpl })
    const costUsd = usd(audience, r.inputTokens, r.outputTokens)
    const usageId = await logUsage({ userId: v.userId, model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, costUsd, costEgp: costUsd * ai.usdToEgp, latencyMs: r.latencyMs, success: true })
    const config: PlanConfig = { categoryKeys: r.output.categoryKeys, searchTerms: r.output.searchTerms.filter((t) => t.trim().length >= 2 && t.length <= 60), objective: inputs.objective }
    const area = areaLabel(inputs)
    const p = r.output.presentation
    const violations = planTextViolations([p.headline, p.summary, ...p.reasons, p.openingMessage].join("\n"), area)
    if (violations.length) log.info({ violations }, "plan wording replaced by deterministic copy")
    const aiPart: CachedAiPart | null = violations.length ? null : { ...p, clarification: r.output.clarification }
    const out = finish(config, aiPart, "AI", usageId)
    if (aiPart) {
      const expiresAt = new Date(Date.now() + audience.cacheTtlDays * 86_400_000)
      await prisma.audienceConfigCache
        .upsert({
          where: { fingerprint },
          create: { fingerprint, config: out.config as unknown as Prisma.InputJsonValue, presentation: aiPart as unknown as Prisma.InputJsonValue, expiresAt },
          update: { config: out.config as unknown as Prisma.InputJsonValue, presentation: aiPart as unknown as Prisma.InputJsonValue, expiresAt },
        })
        .catch(() => {})
    }
    return out
  } catch (e) {
    const kind = e instanceof AiError ? e.kind : "UNKNOWN"
    const tokens = e as { inputTokens?: number; outputTokens?: number }
    const costUsd = usd(audience, tokens.inputTokens ?? 0, tokens.outputTokens ?? 0)
    await logUsage({ userId: v.userId, model: audience.model, inputTokens: tokens.inputTokens, outputTokens: tokens.outputTokens, costUsd, costEgp: costUsd * ai.usdToEgp, success: false, errorCode: kind })
    log.warn({ kind }, "plan model failed — deterministic fallback")
    return fallback()
  }
}

/**
 * Generate (or deliberately regenerate) a plan. Returns immediately with the
 * existing plan when it is already READY (no AI call), when another request
 * holds the lock (status CONFIGURING — poll GET), or after purchase.
 */
export async function generatePlan(v: PlanViewer, id: string, opts: { regenerate?: boolean; fetchImpl?: typeof fetch } = {}): Promise<PublicPlan> {
  const plan = await loadOwned(v, id)
  const cfg = await getConfig("audience")
  if ((LOCKED_AFTER_PURCHASE as readonly string[]).includes(plan.status)) return publicOf(plan)
  if (plan.status === "READY" && !opts.regenerate) return publicOf(plan)
  if (opts.regenerate && plan.status === "READY" && !canRegenerate(plan, cfg)) throw new AppError("LIMIT_REACHED", "استخدمت كل مرات إعادة التجهيز للخطة دي. تقدر تعدّل إجاباتك وتعمل خطة جديدة.")

  const now = new Date()
  const claimed = await prisma.audiencePlan.updateMany({
    where: {
      id: plan.id,
      OR: [
        { status: { in: [...EDITABLE] }, OR: [{ lockedUntil: null }, { lockedUntil: { isSet: false } }, { lockedUntil: { lt: now } }] },
        { status: "CONFIGURING", lockedUntil: { lt: now } },
      ],
    },
    data: { status: "CONFIGURING", lockedUntil: new Date(now.getTime() + LOCK_MS) },
  })
  // Someone else is generating this plan right now: return it as-is (CONFIGURING) — never a second call.
  if (claimed.count !== 1) return publicOf(await loadOwned(v, id))

  try {
    const inputs = planInputsSchema.parse(plan.inputs)
    const out = await produce(inputs, v, { fetchImpl: opts.fetchImpl, regenerate: !!opts.regenerate })
    const updated = await prisma.audiencePlan.update({
      where: { id: plan.id },
      data: {
        status: "READY", lockedUntil: null,
        config: out.config as unknown as Prisma.InputJsonValue, presentation: out.presentation as unknown as Prisma.InputJsonValue,
        source: out.source, fingerprint: out.fingerprint, promptVersion: PLAN_PROMPT_VERSION, schemaVersion: PLAN_SCHEMA_VERSION,
        aiUsageEventId: out.aiUsageEventId, generatedAt: new Date(), generations: { increment: 1 },
      },
    })
    return publicOf(updated)
  } catch (e) {
    await prisma.audiencePlan.update({ where: { id: plan.id }, data: { status: "FAILED", lockedUntil: null } }).catch(() => {})
    log.error({ err: e instanceof Error ? e.message : e }, "plan generation failed")
    if (e instanceof AppError) throw e
    throw new AppError("PLAN_FAILED", "مقدرناش نجهز الخطة دلوقتي. جرّب تاني بعد شوية.")
  }
}

/** Answer the plan's single clarification: a deterministic objective change (no AI call). */
export async function applyClarification(v: PlanViewer, id: string, objective: Objective): Promise<PublicPlan> {
  const plan = await loadOwned(v, id)
  const pres = planPresentationSchema.safeParse(plan.presentation)
  if (plan.status !== "READY" || !pres.success || !pres.data.clarification) throw new AppError("CONFLICT", "مفيش سؤال محتاج إجابة في الخطة دي")
  if (!pres.data.clarification.options.some((o) => o.objective === objective)) throw new AppError("VALIDATION_FAILED", "اختيار غير متاح")
  const inputs: PlanInputs = { ...planInputsSchema.parse(plan.inputs), objective }
  const config: PlanConfig = { ...planConfigSchema.parse(plan.config), objective }
  const compiled = compilePlan(inputs, config, { requestedCount: 1, support: await activeFilterSupport() })
  const presentation: PlanPresentation = { ...pres.data, criteria: criteriaLabels(compiled.criteria, pres.data.area, pres.data.categories.length > 0), clarification: null }
  const updated = await prisma.audiencePlan.update({
    where: { id: plan.id },
    data: { inputs: inputs as unknown as Prisma.InputJsonValue, config: config as unknown as Prisma.InputJsonValue, presentation: presentation as unknown as Prisma.InputJsonValue },
  })
  return publicOf(updated)
}

// ------------------------------ Phase 1: package pick + coverage ------------------------------

/**
 * Remember the package the customer picked on the plan reveal (no account
 * needed). Checkout and the dashboard recommend exactly this package. Records
 * `package_selected` server-side (no consent needed for a server event).
 */
export async function selectPlanPackage(v: PlanViewer, id: string, packageKey: string): Promise<PublicPlan> {
  const plan = await loadOwned(v, id)
  if (!catalogPackage(packageKey)) throw new AppError("NOT_FOUND", "الباقة غير متاحة")
  if ((LOCKED_AFTER_PURCHASE as readonly string[]).includes(plan.status) && plan.status !== "PAYMENT_PENDING") throw new AppError("CONFLICT", "الخطة دي اتدفعت بالفعل")
  const updated = plan.packageKey === packageKey ? plan : await prisma.audiencePlan.update({ where: { id: plan.id }, data: { packageKey } })
  await trackServer("package_selected", { userId: v.userId, dedupeKey: `package_selected:${plan.id}:${packageKey}`, props: { packageKey, placement: "plan" } })
  return publicOf(updated)
}

/** Honest coverage estimate for the plan reveal (owned plans only; cached, see coverage.ts). */
export async function getPlanCoverage(v: PlanViewer, id: string): Promise<CoverageEstimate> {
  const plan = await loadOwned(v, id)
  const scope = scopeOf(plan)
  if (!scope) throw new AppError("CONFLICT", "الخطة لسه مش جاهزة")
  return estimateCoverage(plan.id, scope)
}

// ------------------------------ Server-only access ------------------------------

/** Owned plan with its private config — for checkout/launch on the server. Never return this to a client. */
export async function getOwnedPlanRecord(userId: string, id: string): Promise<AudiencePlan> {
  return loadOwned({ userId, anonHash: null, ip: null }, id)
}
