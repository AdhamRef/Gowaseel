import type { Prisma, SourceProvider } from "@prisma/client"
import { z } from "zod"
import { prisma, withTransaction } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"
import { getConfig } from "../config/adminConfig"
import { canonicalizeQuery } from "../search/query"
import { credentialStatus, getAdapter, listAdapters } from "./registry"
import { isRetiredAdapter } from "./sources"
import { isFreeMode, quotaUsage } from "./freeTier"
import { checkEligibility, DEFAULT_POLICY_KEY, expectedCostPerQualified, getActivePolicy, observedStats, toRuntimeConfig } from "./routing"
import { computeVendorCost, effectiveCostPerQualified, estimatePageCostEgp, packageMargin, toEgp } from "./cost"
import { checkBudget, providerSpendSummary } from "./budget"
import type { CostModel } from "./types"

type Actor = { id: string; role: string }

const uses = z.array(z.enum(["DISPLAY", "EXPORT", "REUSE", "CACHE"]))
const costModelSchema = z.object({
  perRun: z.number().min(0).optional(),
  perQuery: z.number().min(0).optional(),
  perRawRecord: z.number().min(0).optional(),
  perDetailCall: z.number().min(0).optional(),
  perEnrichmentCall: z.number().min(0).optional(),
  fixedMinimum: z.number().min(0).optional(),
})

export const providerPatchSchema = z.object({
  enabled: z.boolean().optional(),
  priority: z.number().int().min(0).max(10_000).optional(),
  permittedUses: uses.optional(),
  rightsStatus: z.enum(["UNREVIEWED", "APPROVED", "RESTRICTED", "BLOCKED"]).optional(),
  rightsNotes: z.string().max(4000).optional(),
  supportedCategories: z.array(z.string().max(64)).max(100).optional(),
  supportedRegions: z.array(z.string().max(64)).max(50).optional(),
  currency: z.string().length(3).optional(),
  costModel: costModelSchema.optional(),
  fxRateToEgp: z.number().positive().max(10_000).optional(),
  maxRecordsPerRequest: z.number().int().min(1).max(500).optional(),
  concurrency: z.number().int().min(1).max(20).optional(),
  rateLimitPerMinute: z.number().int().min(0).max(10_000).optional(),
  timeoutMs: z.number().int().min(1000).max(300_000).optional(),
  retryCount: z.number().int().min(0).max(5).optional(),
  dailySpendCapEgp: z.number().min(0).max(1_000_000).optional(),
  monthlySpendCapEgp: z.number().min(0).max(10_000_000).optional(),
  maxSpendPerJobEgp: z.number().min(0).max(1_000_000).optional(),
  fallbackEligible: z.boolean().optional(),
  freshnessDays: z.number().int().min(1).max(365).optional(),
  minQualityScore: z.number().int().min(0).max(100).optional(),
  requiredFields: z.array(z.enum(["phone", "website", "email", "address", "coordinates", "category"])).optional(),
})

export const policyPatchSchema = z.object({
  mode: z.enum(["MANUAL_PRIMARY", "CHEAPEST_ELIGIBLE", "QUALITY_FIRST", "AUTO_BALANCED"]).optional(),
  primaryProviderKey: z.string().max(64).nullable().optional(),
  fallbackChain: z.array(z.string().max(64)).max(10).optional(),
  useCacheFirst: z.boolean().optional(),
  killSwitch: z.boolean().optional(),
  targetGrossMarginPct: z.number().min(0).max(100).optional(),
  maxInternalCostPerRecordEgp: z.number().min(0).max(1000).optional(),
  infraCostPerRecordEgp: z.number().min(0).max(1000).optional(),
  paymentCostPct: z.number().min(0).max(100).optional(),
  globalDailySpendCapEgp: z.number().min(0).max(10_000_000).optional(),
})

/** Which changes need an explicit "I understand" confirmation. */
export function highRiskProviderChanges(current: SourceProvider, patch: z.infer<typeof providerPatchSchema>): string[] {
  const risks: string[] = []
  if (patch.enabled === true && !current.enabled) risks.push("ENABLE_PROVIDER")
  if (patch.permittedUses?.some((u) => (u === "EXPORT" || u === "REUSE") && !current.permittedUses.includes(u))) risks.push("WIDEN_DATA_RIGHTS")
  if (patch.rightsStatus === "APPROVED" && current.rightsStatus !== "APPROVED") risks.push("APPROVE_RIGHTS")
  for (const k of ["dailySpendCapEgp", "monthlySpendCapEgp", "maxSpendPerJobEgp"] as const) {
    const v = patch[k]
    if (v !== undefined && (current[k] === 0 ? v > 0 : v > current[k] * 2)) risks.push(`RAISE_${k}`)
  }
  if (patch.costModel && JSON.stringify(patch.costModel) !== JSON.stringify(current.costModel)) risks.push("COST_MODEL_CHANGE")
  if (patch.fxRateToEgp !== undefined && Math.abs(patch.fxRateToEgp - current.fxRateToEgp) / current.fxRateToEgp > 0.2) risks.push("FX_CHANGE_GT_20PCT")
  return risks
}

function snapshotOf(p: SourceProvider) {
  const { id: _id, createdAt: _c, updatedAt: _u, health: _h, lastHealthCheckAt: _l, lastHealthMessage: _m, lastLatencyMs: _lat, circuitState: _cs, circuitOpenedUntil: _co, consecutiveFailures: _cf, ...rest } = p
  return rest
}

export async function updateProvider(actor: Actor, key: string, input: unknown, opts: { confirm?: boolean; reason?: string }) {
  const patch = providerPatchSchema.parse(input)
  const current = await prisma.sourceProvider.findUnique({ where: { key } })
  if (!current) throw new AppError("NOT_FOUND", "المصدر غير موجود")
  if (patch.enabled === true && isRetiredAdapter(current.adapterKey)) throw new AppError("VALIDATION_FAILED", "المصدر ده اتوقف نهائيًا ومينفعش يتفعّل تاني.")
  const adapter = getAdapter(current.adapterKey)
  if (adapter?.capabilities.defaultRights.displayRestricted && patch.permittedUses?.some((u) => !adapter.capabilities.defaultRights.contentUses.includes(u) && u !== "CACHE")) {
    throw new AppError("VALIDATION_FAILED", "شروط هذا المصدر لا تسمح بالتصدير أو إعادة الاستخدام", { allowed: adapter.capabilities.defaultRights.contentUses })
  }
  const risks = highRiskProviderChanges(current, patch)
  if (risks.length && !opts.confirm) throw new AppError("CONFLICT", "التغيير ده عالي الخطورة ومحتاج تأكيد", { requiresConfirmation: true, risks })
  if (risks.length && !opts.reason?.trim()) throw new AppError("VALIDATION_FAILED", "اكتب سبب التغيير")

  return withTransaction(async (tx) => {
    const version = current.configVersion + 1
    const data: Prisma.SourceProviderUpdateInput = { ...patch, configVersion: version } as Prisma.SourceProviderUpdateInput
    if (patch.rightsStatus) data.rightsReviewedAt = new Date()
    if (patch.fxRateToEgp !== undefined) data.fxRateUpdatedAt = new Date()
    if (patch.costModel) data.costModel = patch.costModel as Prisma.InputJsonValue
    const updated = await tx.sourceProvider.update({ where: { key }, data })
    await tx.providerConfigVersion.create({
      data: { providerKey: key, version, snapshot: snapshotOf(updated) as unknown as Prisma.InputJsonValue, changedById: actor.id, reason: opts.reason },
    })
    await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "SourceProvider", entityId: key, action: "PROVIDER_UPDATED", meta: { version, changes: patch, risks, reason: opts.reason ?? null } }, tx)
    return updated
  })
}

export async function rollbackProvider(actor: Actor, key: string, version: number, reason: string) {
  const v = await prisma.providerConfigVersion.findUnique({ where: { providerKey_version: { providerKey: key, version } } })
  if (!v) throw new AppError("NOT_FOUND", "النسخة غير موجودة")
  const snap = v.snapshot as Record<string, unknown>
  const restore = providerPatchSchema.parse(Object.fromEntries(Object.entries(snap).filter(([k]) => k in providerPatchSchema.shape)))
  return updateProvider(actor, key, restore, { confirm: true, reason: `rollback to v${version}: ${reason}` })
}

export async function updatePolicy(actor: Actor, input: unknown, opts: { confirm?: boolean; reason?: string }) {
  const patch = policyPatchSchema.parse(input)
  const current = await getActivePolicy()
  const providers = await prisma.sourceProvider.findMany({ select: { key: true, adapterKey: true } })
  const known = new Map(providers.map((p) => [p.key, p.adapterKey]))
  for (const k of [patch.primaryProviderKey, ...(patch.fallbackChain ?? [])]) {
    if (k && !known.has(k)) throw new AppError("VALIDATION_FAILED", `المصدر ${k} غير مثبت`)
  }
  // Single-provider policy: no fallbacks, and a retired source can never be routed to.
  if (patch.fallbackChain?.length) throw new AppError("VALIDATION_FAILED", "مفيش مصادر بديلة: البحث الجديد بيستخدم المصدر الأساسي بس (Outscraper).")
  if (patch.primaryProviderKey && isRetiredAdapter(known.get(patch.primaryProviderKey) ?? "")) {
    throw new AppError("VALIDATION_FAILED", "المصدر ده اتوقف نهائيًا ومينفعش يبقى المصدر الأساسي.")
  }
  const risks: string[] = []
  if (patch.primaryProviderKey !== undefined && patch.primaryProviderKey !== current.primaryProviderKey) risks.push("CHANGE_PRIMARY_PROVIDER")
  if (patch.mode !== undefined && patch.mode !== current.mode) risks.push("CHANGE_ROUTING_MODE")
  if (patch.killSwitch !== undefined && patch.killSwitch !== current.killSwitch) risks.push(patch.killSwitch ? "KILL_SWITCH_ON" : "KILL_SWITCH_OFF")
  if (patch.globalDailySpendCapEgp !== undefined && patch.globalDailySpendCapEgp > current.globalDailySpendCapEgp * 2) risks.push("RAISE_globalDailySpendCapEgp")
  if (risks.length && !opts.confirm) throw new AppError("CONFLICT", "التغيير ده عالي الخطورة ومحتاج تأكيد", { requiresConfirmation: true, risks })
  if (risks.length && !opts.reason?.trim()) throw new AppError("VALIDATION_FAILED", "اكتب سبب التغيير")
  return withTransaction(async (tx) => {
    const version = current.version + 1
    const updated = await tx.providerRoutingPolicy.update({ where: { key: DEFAULT_POLICY_KEY }, data: { ...patch, version, updatedById: actor.id } })
    const { id: _id, createdAt: _c, updatedAt: _u, ...snap } = updated
    await tx.routingPolicyVersion.create({ data: { policyKey: DEFAULT_POLICY_KEY, version, snapshot: snap as unknown as Prisma.InputJsonValue, changedById: actor.id, reason: opts.reason } })
    await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "ProviderRoutingPolicy", entityId: DEFAULT_POLICY_KEY, action: "POLICY_UPDATED", meta: { version, changes: patch, reason: opts.reason ?? null } }, tx)
    return updated
  })
}

export async function rollbackPolicy(actor: Actor, version: number, reason: string) {
  const v = await prisma.routingPolicyVersion.findUnique({ where: { policyKey_version: { policyKey: DEFAULT_POLICY_KEY, version } } })
  if (!v) throw new AppError("NOT_FOUND", "النسخة غير موجودة")
  const snap = v.snapshot as Record<string, unknown>
  const restore = policyPatchSchema.parse(Object.fromEntries(Object.entries(snap).filter(([k]) => k in policyPatchSchema.shape)))
  // Old versions may carry fallbacks from before the single-provider policy: never restore them.
  return updatePolicy(actor, { ...restore, fallbackChain: [] }, { confirm: true, reason: `rollback to v${version}: ${reason}` })
}

export async function providerConsole() {
  const [providers, policy] = await Promise.all([prisma.sourceProvider.findMany({ orderBy: { priority: "asc" } }), getActivePolicy()])
  const since30 = new Date(Date.now() - 30 * 86400_000)
  const since24h = new Date(Date.now() - 86400_000)
  const rows = await Promise.all(
    providers.map(async (p) => {
      const adapter = getAdapter(p.adapterKey)
      const [agg, failures24h, spend, latest, coverage] = await Promise.all([
        prisma.providerCostEvent.aggregate({
          where: { providerKey: p.key, kind: "USAGE", createdAt: { gte: since30 } },
          _sum: { rawCount: true, uniqueQualifiedCount: true, duplicateCount: true, unusableCount: true, cacheHits: true, costEgp: true, costVendor: true, errorCount: true },
          _avg: { latencyMs: true },
          _count: true,
        }),
        prisma.providerCostEvent.count({ where: { providerKey: p.key, createdAt: { gte: since24h }, errorCount: { gt: 0 } } }),
        providerSpendSummary(p.key),
        prisma.providerCostEvent.findFirst({ where: { providerKey: p.key, kind: { in: ["USAGE", "INVOICE"] }, costVendor: { gt: 0 } }, orderBy: { createdAt: "desc" } }),
        prisma.business.groupBy({ by: ["governorateKey", "categoryKey"], where: { primarySource: p.adapterKey }, _count: { _all: true }, orderBy: { _count: { governorateKey: "desc" } }, take: 10 }),
      ])
      const raw = agg._sum.rawCount ?? 0
      const qualified = agg._sum.uniqueQualifiedCount ?? 0
      const cost = agg._sum.costEgp ?? 0
      const eligibility = checkEligibility(p)
      const freeMode = isFreeMode(adapter, (p.costModel ?? {}) as CostModel, p.fxRateToEgp, p.maxRecordsPerRequest)
      const quota = adapter && freeMode ? await quotaUsage(adapter, p.key) : null
      return {
        provider: p,
        adapter: adapter ? { displayName: adapter.capabilities.displayName, fields: adapter.capabilities.fields, rightsSummary: adapter.capabilities.rightsSummary, docsUrl: adapter.capabilities.docsUrl ?? null, displayRestricted: adapter.capabilities.defaultRights.displayRestricted } : null,
        installed: !!adapter,
        pricing: adapter
          ? {
              model: adapter.capabilities.pricing.model,
              summary: adapter.capabilities.pricing.summary,
              pricingUrl: adapter.capabilities.pricing.pricingUrl ?? null,
              freeMode,
              quota: quota?.quota ?? null,
              usedToday: quota?.usedToday ?? 0,
              usedMonth: quota?.usedMonth ?? 0,
            }
          : null,
        credentials: adapter ? credentialStatus(adapter) : [],
        eligibility,
        metrics30d: {
          calls: agg._count,
          raw,
          qualified,
          duplicatePct: raw ? ((agg._sum.duplicateCount ?? 0) / raw) * 100 : null,
          unusablePct: raw ? ((agg._sum.unusableCount ?? 0) / raw) * 100 : null,
          cacheHits: agg._sum.cacheHits ?? 0,
          cacheHitRate: qualified ? (agg._sum.cacheHits ?? 0) / qualified : null,
          costEgp: cost,
          costPer1000RawEgp: raw ? (cost / raw) * 1000 : null,
          costPer1000QualifiedEgp: qualified ? (cost / qualified) * 1000 : null,
          avgLatencyMs: agg._avg.latencyMs,
          errors: agg._sum.errorCount ?? 0,
        },
        failures24h,
        spend,
        latestObservedCost: latest ? { costVendor: latest.costVendor, currency: latest.currency, kind: latest.kind, at: latest.createdAt } : null,
        fxStale: !p.fxRateUpdatedAt || Date.now() - p.fxRateUpdatedAt.getTime() > 30 * 86400_000,
        coverage: coverage.map((c) => ({ governorateKey: c.governorateKey, categoryKey: c.categoryKey, count: c._count._all })),
      }
    }),
  )
  const installedNotConfigured = listAdapters()
    .filter((a) => !providers.some((p) => p.adapterKey === a.capabilities.adapterKey))
    .map((a) => a.capabilities.adapterKey)
  return { policy, providers: rows, installedNotConfigured }
}

export async function runHealthCheck(actor: Actor, key: string) {
  const p = await prisma.sourceProvider.findUnique({ where: { key } })
  if (!p) throw new AppError("NOT_FOUND", "المصدر غير موجود")
  const adapter = getAdapter(p.adapterKey)
  if (!adapter) throw new AppError("NOT_FOUND", "المصدر غير مثبت")
  const controller = new AbortController()
  const res = await adapter.healthCheck({ config: toRuntimeConfig(p), signal: controller.signal, fetchImpl: fetch, getSecret: (k) => process.env[k] })
  await prisma.sourceProvider.update({
    where: { key },
    data: { health: res.ok ? "HEALTHY" : "DOWN", lastHealthCheckAt: new Date(), lastHealthMessage: res.message.slice(0, 300), lastLatencyMs: res.latencyMs },
  })
  await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "SourceProvider", entityId: key, action: "HEALTH_CHECK", meta: { ok: res.ok } })
  return res
}

export const simulateSchema = z.object({
  categoryKey: z.string().max(64),
  governorateKey: z.string().max(64),
  cityKey: z.string().max(64).nullable().optional(),
  records: z.number().int().min(1).max(5000).default(100),
})

/** READ-ONLY comparison. All numbers are labeled estimates. */
export async function simulateProviders(input: unknown) {
  const s = simulateSchema.parse(input)
  const query = canonicalizeQuery({ intent: "BUSINESS", mode: "PAID", categoryKey: s.categoryKey, governorateKey: s.governorateKey, cityKey: s.cityKey ?? null, requestedCount: s.records, requirePhone: false, requireWebsite: false })
  const [providers, policy, packages, cfg] = await Promise.all([
    prisma.sourceProvider.findMany({ orderBy: { priority: "asc" } }),
    getActivePolicy(),
    prisma.creditPackage.findMany({ where: { enabled: true } }),
    getConfig("search"),
  ])
  const avgPricePerCredit = packages.length ? packages.reduce((s2, p) => s2 + p.priceMinor / 100 / p.credits, 0) / packages.length : null
  const rows = await Promise.all(
    providers.filter((p) => p.adapterKey !== "local_cache").map(async (p) => {
      const stats = await observedStats(p.key)
      const yieldUsed = stats.qualifiedYield ?? 0.5
      const perPage = Math.max(1, p.maxRecordsPerRequest)
      const pages = Math.ceil(s.records / Math.max(0.01, perPage * yieldUsed))
      const costVendor = computeVendorCost((p.costModel ?? {}) as CostModel, { runs: pages, queries: pages, rawRecords: pages * perPage })
      const costEgp = toEgp(costVendor, p.fxRateToEgp)
      const perQualified = effectiveCostPerQualified(costEgp, s.records)
      const revenue = avgPricePerCredit !== null ? avgPricePerCredit * s.records * cfg.creditsPerRecord : null
      const totalCost = costEgp + s.records * policy.infraCostPerRecordEgp
      const adapter = getAdapter(p.adapterKey)
      return {
        key: p.key,
        name: p.name,
        isDemo: p.isDemo,
        eligibility: checkEligibility(p, query),
        rightsStatus: p.rightsStatus,
        exportable: p.permittedUses.includes("EXPORT") && !adapter?.capabilities.defaultRights.displayRestricted,
        assumptions: { yieldSource: stats.qualifiedYield === null ? "ASSUMED_50PCT" : "OBSERVED_30D", qualifiedYield: yieldUsed, pages, rawPerPage: perPage },
        estimatedCostEgp: costEgp,
        estimatedCostPerQualifiedEgp: perQualified,
        expectedCostPerQualifiedEgp: expectedCostPerQualified(p, stats),
        projectedGrossMarginPct: revenue ? ((revenue - totalCost) / revenue) * 100 : null,
      }
    }),
  )
  return { label: "ESTIMATE — projections from configured formulas and observed yield; not vendor quotes", query, records: s.records, avgPricePerCreditEgp: avgPricePerCredit, providers: rows }
}

export const benchmarkSchema = z.object({
  providerKey: z.string().max(64),
  categoryKey: z.string().max(64),
  governorateKey: z.string().max(64),
  cityKey: z.string().max(64).nullable().optional(),
  maxRecords: z.number().int().min(1).max(20),
  maxBudgetEgp: z.number().positive().max(500),
  confirm: z.literal(true),
})

/**
 * Small bounded LIVE benchmark: one page, ≤20 records, admin-confirmed
 * budget, 25s timeout. No customer wallet involved; nothing is persisted
 * except the BENCHMARK cost event.
 */
export async function runBenchmark(actor: Actor, input: unknown) {
  const b = benchmarkSchema.parse(input)
  const p = await prisma.sourceProvider.findUnique({ where: { key: b.providerKey } })
  if (!p) throw new AppError("NOT_FOUND", "المصدر غير موجود")
  const adapter = getAdapter(p.adapterKey)
  if (!adapter) throw new AppError("NOT_FOUND", "المصدر غير مثبت")
  const query = canonicalizeQuery({ intent: "BUSINESS", mode: "PAID", categoryKey: b.categoryKey, governorateKey: b.governorateKey, cityKey: b.cityKey ?? null, requestedCount: b.maxRecords, requirePhone: false, requireWebsite: false })
  const elig = checkEligibility({ ...p, enabled: true }, query)
  const blocking = elig.reasons.filter((r) => r !== "DISABLED" && r !== "SPEND_CAPS_NOT_SET")
  if (blocking.length) throw new AppError("PROVIDER_UNAVAILABLE", "المصدر غير مؤهل للاختبار", { reasons: blocking })
  const config = { ...toRuntimeConfig(p), timeoutMs: Math.min(p.timeoutMs, 25_000), retryCount: 0, maxSpendPerJobEgp: b.maxBudgetEgp }
  const projected = estimatePageCostEgp(config.costModel, config.fxRateToEgp, b.maxRecords)
  if (projected > b.maxBudgetEgp) throw new AppError("BUDGET_EXCEEDED", "التكلفة المتوقعة أعلى من الميزانية اللي حددتها", { projected })
  const policy = await getActivePolicy()
  const budget = await checkBudget({ config: { ...config, dailySpendCapEgp: config.dailySpendCapEgp || b.maxBudgetEgp, monthlySpendCapEgp: config.monthlySpendCapEgp || b.maxBudgetEgp }, projectedCostEgp: projected, jobSpentEgp: 0, globalDailyCapEgp: policy.globalDailySpendCapEgp })
  if (!budget.allowed) throw new AppError("BUDGET_EXCEEDED", "الاختبار هيتخطى سقف الصرف", { reason: budget.reason })
  const started = Date.now()
  const controller = new AbortController()
  const page = await adapter.search(
    { query, jobId: "benchmark", userId: actor.id, limit: b.maxRecords, cursor: null, isDemoJob: p.isDemo },
    { config, signal: controller.signal, fetchImpl: fetch, getSecret: (k) => process.env[k] },
  )
  const latencyMs = Date.now() - started
  const { normalizeRaw } = await import("../discovery/normalize")
  const { qualify } = await import("../discovery/qualify")
  const normalized = page.items.map((r) => normalizeRaw(r, query, { isDemo: p.isDemo }))
  const seen = new Set<string>()
  let qualified = 0
  let dup = 0
  const completeness = { phone: 0, website: 0, address: 0 }
  for (const n of normalized) {
    const k = n.externalId ?? `${n.normalizedName}|${n.phones[0] ?? ""}`
    if (seen.has(k)) {
      dup++
      continue
    }
    seen.add(k)
    if (n.phones.length) completeness.phone++
    if (n.website) completeness.website++
    if (n.address) completeness.address++
    if (qualify({ ...n, governorateKey: n.geo.governorateKey }, { anyOf: ["phone", "website"], requirePhone: false, requireWebsite: false, minCoverageScore: 0, providerRequiredFields: [] }).qualified) qualified++
  }
  const costVendor = page.usage.vendorReportedCost ?? computeVendorCost(config.costModel, page.usage)
  const costEgp = toEgp(costVendor, config.fxRateToEgp)
  const ev = await prisma.providerCostEvent.create({
    data: {
      providerKey: p.key, kind: "BENCHMARK", requestCount: page.usage.requests, rawCount: page.usage.rawRecords, uniqueQualifiedCount: qualified,
      duplicateCount: dup, unusableCount: normalized.length - dup - qualified, costVendor, currency: p.currency, fxRateToEgp: p.fxRateToEgp,
      costEgp, latencyMs, configVersion: p.configVersion, createdById: actor.id, note: `benchmark ${b.categoryKey}/${b.governorateKey}`,
    },
  })
  await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "SourceProvider", entityId: p.key, action: "BENCHMARK_RUN", meta: { costEgp, raw: page.usage.rawRecords, qualified, maxBudgetEgp: b.maxBudgetEgp } })
  return { eventId: ev.id, raw: page.usage.rawRecords, unique: seen.size, qualified, duplicates: dup, completeness, latencyMs, costEgp, costPerQualifiedEgp: effectiveCostPerQualified(costEgp, qualified) }
}

export const invoiceSchema = z.object({
  providerKey: z.string().max(64),
  costVendor: z.number().min(0),
  currency: z.string().length(3),
  fxRateToEgp: z.number().positive(),
  note: z.string().max(500),
})

/** Record an actual vendor invoice (distinct from formula estimates). */
export async function recordInvoice(actor: Actor, input: unknown) {
  const d = invoiceSchema.parse(input)
  const ev = await prisma.providerCostEvent.create({
    data: { providerKey: d.providerKey, kind: "INVOICE", costVendor: d.costVendor, currency: d.currency, fxRateToEgp: d.fxRateToEgp, costEgp: toEgp(d.costVendor, d.fxRateToEgp), note: d.note, createdById: actor.id },
  })
  await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "ProviderCostEvent", entityId: ev.id, action: "INVOICE_RECORDED", meta: { providerKey: d.providerKey, costVendor: d.costVendor, currency: d.currency } })
  return ev
}

/** Internal cost waterfall + package margins (never shown to customers). */
export async function costSummary(days = 30) {
  const since = new Date(Date.now() - days * 86400_000)
  const [policy, packages, cfg, byProvider, delivered, invoices, ordersAgg] = await Promise.all([
    getActivePolicy(),
    prisma.creditPackage.findMany({ orderBy: { sortOrder: "asc" } }),
    getConfig("search"),
    prisma.providerCostEvent.groupBy({ by: ["providerKey", "kind"], where: { createdAt: { gte: since } }, _sum: { costEgp: true, rawCount: true, uniqueQualifiedCount: true, retries: true, detailCalls: true, enrichmentCalls: true } }),
    prisma.searchResult.count({ where: { deliveredAt: { gte: since }, isDemo: false } }),
    prisma.providerCostEvent.findMany({ where: { kind: "INVOICE", createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.paymentOrder.aggregate({ where: { status: "APPROVED", approvedAt: { gte: since } }, _sum: { amountMinor: true }, _count: true }),
  ])
  const usage = byProvider.filter((r) => r.kind === "USAGE")
  const discoveryCost = usage.reduce((s, r) => s + (r._sum.costEgp ?? 0), 0)
  const benchmarkCost = byProvider.filter((r) => r.kind === "BENCHMARK").reduce((s, r) => s + (r._sum.costEgp ?? 0), 0)
  const invoiceTotal = byProvider.filter((r) => r.kind === "INVOICE").reduce((s, r) => s + (r._sum.costEgp ?? 0), 0)
  const qualified = usage.reduce((s, r) => s + (r._sum.uniqueQualifiedCount ?? 0), 0)
  const infra = delivered * policy.infraCostPerRecordEgp
  const perQualified = effectiveCostPerQualified(discoveryCost, qualified)
  const margins = packages.map((p) => {
    const m = packageMargin({ packagePriceEgp: p.priceMinor / 100, packageCredits: p.credits, creditsPerRecord: cfg.creditsPerRecord, costPerQualifiedEgp: perQualified, infraCostPerRecordEgp: policy.infraCostPerRecordEgp, paymentCostPct: policy.paymentCostPct })
    const warnings: string[] = []
    if (m.marginPct !== null && m.marginPct < policy.targetGrossMarginPct) warnings.push("BELOW_TARGET_MARGIN")
    if (perQualified !== null && perQualified > policy.maxInternalCostPerRecordEgp) warnings.push("COST_PER_RECORD_ABOVE_THRESHOLD")
    return { key: p.key, name: p.name, priceEgp: p.priceMinor / 100, credits: p.credits, enabled: p.enabled, ...m, warnings }
  })
  const fxStale = await prisma.sourceProvider.findMany({ where: { enabled: true, isDemo: false, OR: [{ fxRateUpdatedAt: null }, { fxRateUpdatedAt: { isSet: false } }, { fxRateUpdatedAt: { lt: new Date(Date.now() - 30 * 86400_000) } }] }, select: { key: true } })
  return {
    label: "Internal metrics. USAGE = configured-formula estimates (or vendor-reported where available); INVOICE = admin-entered vendor bills.",
    days,
    waterfall: {
      discoveryEstimateEgp: discoveryCost,
      benchmarkEgp: benchmarkCost,
      retries: usage.reduce((s, r) => s + (r._sum.retries ?? 0), 0),
      detailCalls: usage.reduce((s, r) => s + (r._sum.detailCalls ?? 0), 0),
      enrichmentCalls: usage.reduce((s, r) => s + (r._sum.enrichmentCalls ?? 0), 0),
      infrastructureEstimateEgp: infra,
      paymentCostPct: policy.paymentCostPct,
      invoicedEgp: invoiceTotal,
      estimateVsInvoiceDeltaEgp: invoiceTotal ? invoiceTotal - discoveryCost : null,
    },
    deliveredRecords: delivered,
    uniqueQualified: qualified,
    effectiveCostPerQualifiedEgp: perQualified,
    revenueApprovedEgp: (ordersAgg._sum.amountMinor ?? 0) / 100,
    approvedOrders: ordersAgg._count,
    byProvider: byProvider.map((r) => ({ providerKey: r.providerKey, kind: r.kind, costEgp: r._sum.costEgp ?? 0, raw: r._sum.rawCount ?? 0, qualified: r._sum.uniqueQualifiedCount ?? 0 })),
    packages: margins,
    invoices,
    warnings: [...(fxStale.length ? [`FX_STALE:${fxStale.map((f) => f.key).join(",")}`] : []), ...(qualified === 0 && discoveryCost > 0 ? ["SPEND_WITH_ZERO_QUALIFIED"] : [])],
    targetGrossMarginPct: policy.targetGrossMarginPct,
  }
}
