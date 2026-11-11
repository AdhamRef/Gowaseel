import { z } from "zod"
import type { Prisma } from "@prisma/client"
import { prisma, withTransaction, type Tx } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"
import { CACHE_REUSABLE_SOURCES } from "../providers/sources"
import { getCategory } from "../taxonomy/categories"
import { getGovernorate } from "../taxonomy/geo"
import { getConfig } from "../config/adminConfig"
import { applyCreditChange } from "../credits/wallet"
import {
  clampToScope,
  clampToTier,
  grantSource,
  grantTier,
  dcFilterSchema,
  dcPageSchema,
  filterWhere,
  grantRemaining,
  grantState,
  scopeWhere,
  sortOrder,
  takenCampaignName,
  type DcFilter,
  type GrantLike,
} from "./filters"

/**
 * Data center (docs/DATA_CENTER.md). Every business a campaign finds is
 * already stored once in `businesses` (deduped across customers by
 * server/discovery/persist.ts). Admins browse all of it; customers see it only
 * through an admin grant, and only records whose source rights allow REUSE.
 */

const objectId = z.string().regex(/^[a-f0-9]{24}$/)
/** One "take" is capped so a single click never creates a giant campaign. */
export const MAX_TAKE = 500

// ------------------------------ Rights ------------------------------

/**
 * Records a customer may receive through the data center. A record qualifies
 * when it was stored with REUSE permission, or when its source's CURRENT
 * rights review allows REUSE (so turning REUSE on for a provider in
 * /admin/providers shares its older records too). Restricted sources
 * (e.g. Google Places), demo, merged, closed and suppressed records never do.
 */
export async function shareableWhere(): Promise<Prisma.BusinessWhereInput> {
  const providers = await prisma.sourceProvider.findMany({
    where: { adapterKey: { in: [...CACHE_REUSABLE_SOURCES] } },
    select: { adapterKey: true, permittedUses: true, rightsStatus: true },
  })
  const open = providers.filter((p) => p.permittedUses.includes("REUSE") && p.rightsStatus !== "RESTRICTED").map((p) => p.adapterKey)
  return {
    isDemo: false,
    status: "ACTIVE",
    displayRestricted: false,
    primarySource: { in: [...CACHE_REUSABLE_SOURCES] },
    OR: [{ reuseAllowed: true }, ...(open.length ? [{ primarySource: { in: open } }] : [])],
  }
}

// ------------------------------ Admin -------------------------------

type Bucket = { _id: string | null; n: number }

/** Everything the overview needs in one aggregation over real (non-demo) records. */
export async function dataCenterStats(now = new Date()) {
  const since = new Date(now.getTime() - 30 * 86400_000)
  const raw = (await prisma.business.aggregateRaw({
    pipeline: [
      { $match: { isDemo: false, status: { $ne: "MERGED" } } },
      {
        $facet: {
          total: [{ $count: "n" }],
          byStatus: [{ $group: { _id: "$status", n: { $sum: 1 } } }],
          bySource: [{ $group: { _id: "$primarySource", n: { $sum: 1 } } }],
          byGov: [{ $group: { _id: "$governorateKey", n: { $sum: 1 } } }],
          byCategory: [{ $group: { _id: "$categoryKey", n: { $sum: 1 } } }],
          byActivity: [{ $group: { _id: "$activityConfidence", n: { $sum: 1 } } }],
          coverage: [
            {
              $group: {
                _id: null,
                phone: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ["$phones", []] } }, 0] }, 1, 0] } },
                email: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ["$emails", []] } }, 0] }, 1, 0] } },
                social: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ["$socialLinks", []] } }, 0] }, 1, 0] } },
                website: { $sum: { $cond: [{ $gt: ["$website", null] }, 1, 0] } },
                rating: { $sum: { $cond: [{ $gt: ["$sourceRating", null] }, 1, 0] } },
                located: { $sum: { $cond: [{ $gt: ["$lat", null] }, 1, 0] } },
                validated: { $sum: { $cond: [{ $gt: ["$validatedAt", null] }, 1, 0] } },
                ratingSum: { $sum: { $ifNull: ["$sourceRating", 0] } },
              },
            },
          ],
          growth: [
            { $match: { createdAt: { $gte: { $date: since.toISOString() } } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Africa/Cairo" } }, n: { $sum: 1 } } },
          ],
        },
      },
    ],
  })) as unknown as Array<Record<string, unknown[]>>
  const f = raw[0] ?? {}
  const buckets = (k: string) => ((f[k] ?? []) as Bucket[]).map((b) => ({ key: b._id ?? null, count: b.n })).sort((a, b) => b.count - a.count)
  const total = ((f.total?.[0] as { n?: number } | undefined)?.n) ?? 0
  const cov = (f.coverage?.[0] ?? {}) as Record<string, number>

  // Category → group roll-up (sub-types count toward their group).
  const groups = new Map<string, number>()
  for (const b of buckets("byCategory")) {
    const g = b.key ? getCategory(b.key)?.group ?? "other" : "unknown"
    groups.set(g, (groups.get(g) ?? 0) + b.count)
  }

  // 30 daily points in Cairo time (days without records are 0).
  const byDay = new Map(((f.growth ?? []) as Bucket[]).map((b) => [b._id, b.n]))
  const growth = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now.getTime() - (29 - i) * 86400_000)
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
    return { day, count: byDay.get(day) ?? 0 }
  })
  const last7 = growth.slice(-7).reduce((s, d) => s + d.count, 0)
  const prev7 = growth.slice(-14, -7).reduce((s, d) => s + d.count, 0)

  const [shareable, deliveries, campaigns, grants] = await Promise.all([
    shareableWhere().then((where) => prisma.business.count({ where })),
    prisma.searchResult.count({ where: { isDemo: false } }),
    prisma.searchJob.count({ where: { isDemo: false } }),
    prisma.dataCenterGrant.findMany({ select: { leadLimit: true, leadsTaken: true, expiresAt: true, revokedAt: true, categoryKeys: true, governorateKeys: true } }),
  ])

  return {
    total,
    last7,
    prev7,
    shareable,
    deliveries,
    campaigns,
    activeGrants: grants.filter((g) => grantState(g, now) === "ACTIVE").length,
    leadsTakenByGrants: grants.reduce((s, g) => s + g.leadsTaken, 0),
    coverage: {
      phone: cov.phone ?? 0, email: cov.email ?? 0, social: cov.social ?? 0, website: cov.website ?? 0,
      rating: cov.rating ?? 0, located: cov.located ?? 0, validated: cov.validated ?? 0,
      avgRating: cov.rating ? Math.round(((cov.ratingSum ?? 0) / cov.rating) * 10) / 10 : null,
    },
    byStatus: buckets("byStatus"),
    bySource: buckets("bySource"),
    byGovernorate: buckets("byGov"),
    byCategory: buckets("byCategory").slice(0, 30),
    byGroup: [...groups.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count),
    byActivity: buckets("byActivity"),
    growth,
  }
}

const ADMIN_LIST_SELECT = {
  id: true, displayName: true, categoryKey: true, rawCategories: true, governorateKey: true, cityKey: true, districtKey: true,
  address: true, phones: true, website: true, emails: true, socialLinks: true, sourceRating: true, sourceReviewCount: true,
  activityConfidence: true, contactabilityScore: true, operatingStatus: true, status: true, primarySource: true,
  reuseAllowed: true, exportAllowed: true, lat: true, lng: true, createdAt: true, lastCheckedAt: true,
} as const

/** Admin explorer: every real record, any status except merged duplicates. */
export async function adminBrowse(rawQuery: unknown) {
  const q = dcPageSchema.parse(rawQuery)
  const where: Prisma.BusinessWhereInput = { AND: [{ isDemo: false, status: { not: "MERGED" } }, ...filterWhere(q, { admin: true })] }
  const [total, items] = await Promise.all([
    prisma.business.count({ where }),
    prisma.business.findMany({ where, orderBy: sortOrder(q.sort), skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: ADMIN_LIST_SELECT }),
  ])
  return { total, page: q.page, pageSize: q.pageSize, items }
}

/** One record with its provenance and how often campaigns delivered it. */
export async function adminBusinessDetail(id: string) {
  if (!objectId.safeParse(id).success) throw new AppError("NOT_FOUND", "الشركة مش موجودة")
  const business = await prisma.business.findUnique({ where: { id } })
  if (!business || business.isDemo) throw new AppError("NOT_FOUND", "الشركة مش موجودة")
  const [externalIds, evidence, delivered, receivers, firstLast, sharedWhere] = await Promise.all([
    prisma.businessExternalId.findMany({ where: { businessId: id }, select: { source: true, createdAt: true } }),
    prisma.businessEvidence.groupBy({ by: ["field", "source"], where: { businessId: id }, _count: { _all: true }, _max: { capturedAt: true } }),
    prisma.searchResult.count({ where: { businessId: id } }),
    prisma.searchResult.groupBy({ by: ["userId"], where: { businessId: id } }),
    prisma.searchResult.aggregate({ where: { businessId: id }, _min: { deliveredAt: true }, _max: { deliveredAt: true } }),
    shareableWhere(),
  ])
  const shareable = (await prisma.business.count({ where: { AND: [{ id }, sharedWhere] } })) === 1
  return {
    business,
    shareable,
    externalIds,
    evidence: evidence.map((e) => ({ field: e.field, source: e.source, count: e._count._all, lastCapturedAt: e._max.capturedAt })),
    deliveries: { count: delivered, customers: receivers.length, first: firstLast._min.deliveredAt, last: firstLast._max.deliveredAt },
  }
}

/** Admin CSV of the current filter (capped, audit-logged by the route). */
export const ADMIN_EXPORT_MAX = 5000

export async function adminExportRows(rawQuery: unknown) {
  const q = dcFilterSchema.parse(rawQuery)
  const where: Prisma.BusinessWhereInput = { AND: [{ isDemo: false, status: { not: "MERGED" } }, ...filterWhere(q, { admin: true })] }
  return prisma.business.findMany({ where, orderBy: sortOrder(q.sort), take: ADMIN_EXPORT_MAX, select: ADMIN_LIST_SELECT })
}

// ------------------------------ Grants ------------------------------

export const grantInputSchema = z.object({
  userId: objectId,
  categoryKeys: z.array(z.string().max(64)).max(40).default([]),
  governorateKeys: z.array(z.string().max(64)).max(30).default([]),
  leadLimit: z.number().int().min(1).max(1_000_000).nullable().default(null),
  expiresAt: z.coerce.date().nullable().default(null),
  note: z.string().trim().max(300).nullable().default(null),
})

export async function listGrants(now = new Date()) {
  const grants = await prisma.dataCenterGrant.findMany({ orderBy: { updatedAt: "desc" }, take: 500 })
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(grants.flatMap((g) => [g.userId, g.grantedById]).filter((x): x is string => !!x))] } },
    select: { id: true, name: true, email: true },
  })
  const byId = new Map(users.map((u) => [u.id, u]))
  return grants.map((g) => ({
    ...g,
    state: grantState(g, now),
    remaining: grantRemaining(g),
    user: byId.get(g.userId) ?? null,
    grantedBy: g.grantedById ? byId.get(g.grantedById) ?? null : null,
  }))
}

/** Give (or change) a customer's access. Re-granting a revoked user re-opens it; leads already taken still count. */
export async function upsertGrant(admin: { id: string; role: string }, raw: unknown) {
  const input = grantInputSchema.parse(raw)
  const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { id: true, deletedAt: true } })
  if (!user || user.deletedAt) throw new AppError("NOT_FOUND", "المستخدم مش موجود")
  const categoryKeys = [...new Set(input.categoryKeys)]
  const governorateKeys = [...new Set(input.governorateKeys)]
  if (categoryKeys.some((k) => !getCategory(k))) throw new AppError("VALIDATION_FAILED", "نوع نشاط مش معروف")
  if (governorateKeys.some((k) => !getGovernorate(k))) throw new AppError("VALIDATION_FAILED", "محافظة مش معروفة")
  if (input.expiresAt && input.expiresAt.getTime() <= Date.now()) throw new AppError("VALIDATION_FAILED", "تاريخ الانتهاء لازم يكون في المستقبل")
  // An admin grant is always a free, full-tier allowance (it replaces plan access for that user).
  const data = { categoryKeys, governorateKeys, leadLimit: input.leadLimit, expiresAt: input.expiresAt, note: input.note, revokedAt: null, grantedById: admin.id, source: "ADMIN", tier: "FULL" }
  const grant = await prisma.dataCenterGrant.upsert({ where: { userId: input.userId }, create: { userId: input.userId, leadsTaken: 0, ...data }, update: data })
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "DataCenterGrant", entityId: grant.id, action: "DATA_CENTER_GRANT", meta: { userId: input.userId, categoryKeys, governorateKeys, leadLimit: input.leadLimit, expiresAt: input.expiresAt } })
  return grant
}

/** How many shareable records a scope would show (the grant dialog's live preview). */
export async function previewScope(raw: unknown) {
  const s = z.object({ categoryKeys: z.array(z.string().max(64)).max(40).default([]), governorateKeys: z.array(z.string().max(64)).max(30).default([]) }).parse(raw)
  const shared = await shareableWhere()
  const [shareable, all] = await Promise.all([
    prisma.business.count({ where: { AND: [shared, ...scopeWhere(s)] } }),
    prisma.business.count({ where: { AND: [{ isDemo: false, status: "ACTIVE" }, ...scopeWhere(s)] } }),
  ])
  return { shareable, all }
}

export async function revokeGrant(admin: { id: string; role: string }, grantId: string) {
  if (!objectId.safeParse(grantId).success) throw new AppError("NOT_FOUND", "الصلاحية مش موجودة")
  const grant = await prisma.dataCenterGrant.findUnique({ where: { id: grantId } })
  if (!grant) throw new AppError("NOT_FOUND", "الصلاحية مش موجودة")
  if (grant.revokedAt) return grant
  const updated = await prisma.dataCenterGrant.update({ where: { id: grantId }, data: { revokedAt: new Date() } })
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "DataCenterGrant", entityId: grantId, action: "DATA_CENTER_REVOKE", meta: { userId: grant.userId } })
  return updated
}

// ----------------------------- Customer -----------------------------

export async function getGrant(userId: string) {
  return prisma.dataCenterGrant.findUnique({ where: { userId } })
}

/** What the customer's sidebar and page need (null = no access at all). */
export async function getAccess(userId: string, now = new Date()) {
  const g = await getGrant(userId)
  if (!g) return null
  const state = grantState(g, now)
  if (state === "REVOKED") return null
  const source = grantSource(g)
  // Plan access: leads are taken from the customer's normal lead balance.
  let leadBalance: number | null = null
  if (source === "PACKAGE") {
    const [w, search] = await Promise.all([prisma.wallet.findUnique({ where: { userId }, select: { availableCredits: true } }), getConfig("search")])
    leadBalance = Math.floor((w?.availableCredits ?? 0) / Math.max(1, search.creditsPerRecord))
  }
  return {
    state, source, tier: grantTier(g), categoryKeys: g.categoryKeys, governorateKeys: g.governorateKeys,
    leadLimit: g.leadLimit, leadsTaken: g.leadsTaken, remaining: grantRemaining(g), expiresAt: g.expiresAt, leadBalance,
  }
}

async function requireGrant(userId: string, now = new Date()) {
  const g = await getGrant(userId)
  const state = g ? grantState(g, now) : "REVOKED"
  if (!g || state === "REVOKED") throw new AppError("FORBIDDEN", "مركز البيانات مش مفتوح لحسابك. كلّمنا لو محتاجه.")
  if (state === "EXPIRED") throw new AppError("EXPIRED", "صلاحية مركز البيانات انتهت. كلّمنا لو محتاج تمدّها.")
  return { grant: g, state }
}

async function customerWhere(g: GrantLike, f: Partial<DcFilter>): Promise<Prisma.BusinessWhereInput> {
  return { AND: [await shareableWhere(), ...scopeWhere(g), ...filterWhere(clampToScope(f, g))] }
}

/**
 * Customer browsing: names, type, area, rating and WHICH contact channels
 * exist — never the contacts themselves until the lead is taken.
 */
export async function customerBrowse(userId: string, rawQuery: unknown) {
  const { grant } = await requireGrant(userId)
  const tier = grantTier(grant)
  const full = tier === "FULL"
  const q = dcPageSchema.parse(rawQuery)
  const where = await customerWhere(grant, clampToTier(q, tier))
  const [total, rows] = await Promise.all([
    prisma.business.count({ where }),
    prisma.business.findMany({
      where, orderBy: sortOrder(q.sort), skip: (q.page - 1) * q.pageSize, take: q.pageSize,
      select: {
        id: true, displayName: true, categoryKey: true, governorateKey: true, cityKey: true, districtKey: true,
        sourceRating: true, sourceReviewCount: true, activityConfidence: true, phones: true, website: true, emails: true, socialLinks: true,
      },
    }),
  ])
  const owned = new Set(
    (await prisma.searchResult.findMany({ where: { userId, businessId: { in: rows.map((r) => r.id) } }, select: { businessId: true } })).map((r) => r.businessId),
  )
  // BASIC: name, type and governorate. FULL adds city, rating, activity and which contact channels exist.
  return {
    total, page: q.page, pageSize: q.pageSize, tier,
    items: rows.map((r) => ({
      id: r.id, displayName: r.displayName, categoryKey: r.categoryKey, governorateKey: r.governorateKey,
      cityKey: full ? r.cityKey : null, districtKey: full ? r.districtKey : null,
      rating: full ? r.sourceRating : null, reviewCount: full ? r.sourceReviewCount : null, activityConfidence: full ? r.activityConfidence : null,
      has: full ? { phone: r.phones.length > 0, website: !!r.website, email: r.emails.length > 0, social: r.socialLinks.length > 0 } : null,
      owned: owned.has(r.id),
    })),
  }
}

export const takeSchema = z.object({
  /** Explicit picks; otherwise the first `count` matches of `filters`. */
  businessIds: z.array(objectId).min(1).max(MAX_TAKE).optional(),
  filters: dcFilterSchema.partial().optional(),
  count: z.number().int().min(1).max(MAX_TAKE).optional(),
})

/**
 * Take leads: they become a normal completed campaign in the customer's
 * account (results table, saved leads, lists and export all work), with no
 * credit charge — the admin grant is the allowance. Leads the customer
 * already has (from any campaign) are skipped and never counted.
 */
export async function takeLeads(userId: string, raw: unknown, clientKey: string) {
  const input = takeSchema.parse(raw)
  if (!input.businessIds && !input.count) throw new AppError("VALIDATION_FAILED", "اختار شركات أو عدد")
  if (clientKey.length < 8 || clientKey.length > 100) throw new AppError("VALIDATION_FAILED", "Idempotency-Key غير صالح")
  const idempotencyKey = `dc:${userId}:${clientKey}`
  const done = await prisma.searchJob.findUnique({ where: { idempotencyKey } })
  if (done) return { jobId: done.id, taken: done.fulfilledCount, replay: true }

  const { grant } = await requireGrant(userId)
  const paid = grantSource(grant) === "PACKAGE"
  const tierFilters = clampToTier(input.filters ?? {}, grantTier(grant))
  let cpr = 0
  let cap: number | null
  if (paid) {
    // Plan access: every lead taken uses the normal lead balance (same price as a campaign).
    cpr = Math.max(1, (await getConfig("search")).creditsPerRecord)
    const w = await prisma.wallet.findUnique({ where: { userId }, select: { availableCredits: true } })
    cap = Math.floor((w?.availableCredits ?? 0) / cpr)
    if (cap === 0) throw new AppError("INSUFFICIENT_CREDITS", "رصيد الشركات مش كفاية. اشحن رصيدك عشان تاخد شركات من المكتبة.")
  } else {
    cap = grantRemaining(grant)
    if (cap === 0) throw new AppError("FORBIDDEN", "خلصت حصتك من مركز البيانات. كلّمنا لو محتاج زيادة.")
  }
  const want = Math.min(input.businessIds?.length ?? input.count ?? 0, cap ?? MAX_TAKE, MAX_TAKE)

  const owned = (await prisma.searchResult.findMany({ where: { userId }, select: { businessId: true } })).map((r) => r.businessId)
  const base = await customerWhere(grant, tierFilters)
  const where: Prisma.BusinessWhereInput = {
    AND: [base, ...(input.businessIds ? [{ id: { in: input.businessIds } }] : []), ...(owned.length ? [{ id: { notIn: owned } }] : [])],
  }
  const picks = await prisma.business.findMany({
    where, orderBy: sortOrder(input.filters?.sort), take: want,
    select: { id: true, categoryKey: true, governorateKey: true, cityKey: true, activityConfidence: true, contactabilityScore: true },
  })
  if (!picks.length) throw new AppError("CONFLICT", "كل الشركات دي عندك بالفعل أو مش متاحة دلوقتي.")

  const govCounts = new Map<string, number>()
  for (const p of picks) if (p.governorateKey) govCounts.set(p.governorateKey, (govCounts.get(p.governorateKey) ?? 0) + 1)
  const mainGov = input.filters?.governorateKey ?? [...govCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""
  const types = [...new Set(picks.map((p) => p.categoryKey).filter(Boolean) as string[])]
  const now = new Date()
  const filters = {
    intent: "BUSINESS", source: "DATA_CENTER",
    categoryKey: input.filters?.categoryKey ?? (types.length === 1 ? types[0] : null),
    keywords: null, keywordsNormalized: null,
    governorateKey: mainGov, cityKey: input.filters?.cityKey ?? null, districtKey: null,
    requirePhone: input.filters?.hasPhone === "true", requireWebsite: input.filters?.hasWebsite === "true", filters: null,
  }

  try {
    const job = await withTransaction(async (tx) => {
      // Guarded increment: two parallel takes can never exceed the limit.
      const guard: Prisma.DataCenterGrantWhereInput = { id: grant.id, OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }] }
      if (grant.leadLimit != null) guard.leadsTaken = { lte: grant.leadLimit - picks.length }
      const ok = await tx.dataCenterGrant.updateMany({ where: guard, data: { leadsTaken: { increment: picks.length } } })
      if (ok.count !== 1) throw new AppError("CONFLICT", "حصتك اتغيرت — حدّث الصفحة وجرّب تاني.")
      // Conditional debit: throws INSUFFICIENT_CREDITS (rolling the take back) if the balance moved meanwhile.
      if (paid) {
        await applyCreditChange(
          { userId, type: "UNLOCK", availableDelta: -picks.length * cpr, idempotencyKey: `${idempotencyKey}:charge`, referenceType: "DataCenterGrant", referenceId: grant.id, reason: "شركات من مكتبة جوميكسو" },
          tx,
        )
      }
      const created = await tx.searchJob.create({
        data: {
          userId, intent: "BUSINESS", mode: "PAID", productMode: "BASIC",
          campaignName: takenCampaignName(types, [...govCounts.keys()].map((k) => getGovernorate(k)?.ar ?? k)),
          filters: filters as unknown as Prisma.InputJsonValue,
          queryHash: `data_center:${clientKey}`,
          requestedCount: picks.length, estimatedCost: picks.length * cpr, actualCharged: picks.length * cpr, fulfilledCount: picks.length, cacheHits: picks.length,
          status: "COMPLETED", progress: 100, idempotencyKey, isDemo: false,
          providerSnapshot: { source: "DATA_CENTER", grantId: grant.id, chain: [], isDemo: false, pricing: { creditsPerRecord: cpr, charging: paid }, createdAt: now.toISOString() },
          startedAt: now, finishedAt: now,
        },
      })
      await tx.searchResult.createMany({
        data: picks.map((p, i) => ({
          searchJobId: created.id, userId, businessId: p.id, visibility: "UNLOCKED" as const, position: i + 1,
          chargedCredits: cpr, fromCache: true, unlockedAt: now, deliveredAt: now,
          activityConfidence: p.activityConfidence ?? null, contactabilityScore: p.contactabilityScore ?? null,
        })),
      })
      await tx.searchJobEvent.create({ data: { jobId: created.id, type: "CREATED", message: "شركات من مركز البيانات", data: { grantId: grant.id, taken: picks.length } } })
      return created
    })
    await writeAudit({ actorId: userId, actorRole: "CLIENT", entity: "DataCenterGrant", entityId: grant.id, action: "DATA_CENTER_TAKE", meta: { jobId: job.id, taken: picks.length, charged: picks.length * cpr } })
    return { jobId: job.id, taken: picks.length, replay: false }
  } catch (e) {
    const again = await prisma.searchJob.findUnique({ where: { idempotencyKey } })
    if (again) return { jobId: again.id, taken: again.fulfilledCount, replay: true }
    throw e
  }
}

// ----------------------------- Plans -----------------------------

/**
 * Runs inside the payment-settlement transaction. A plan with library access
 * (Growth = BASIC, Scale = FULL — the perk snapshotted on the order) opens the
 * customer's library with no expiry, or raises BASIC → FULL. A purchase never
 * overrides an admin revocation, and a still-active admin allowance keeps its
 * free leads (only the tier is raised).
 */
export async function grantLibraryForOrder(tx: Tx, order: { id: string; userId: string; itemSnapshot: unknown }, actorId: string | null) {
  const level = (order.itemSnapshot as { library?: unknown } | null)?.library
  const tier = level === "BASIC" || level === "FULL" ? level : null
  if (!tier) return null
  const existing = await tx.dataCenterGrant.findUnique({ where: { userId: order.userId } })
  const audit = (grantId: string, action: string) =>
    writeAudit({ actorId, actorRole: actorId ? "ADMIN" : "SYSTEM", entity: "DataCenterGrant", entityId: grantId, action, meta: { userId: order.userId, orderId: order.id, tier } }, tx)
  if (!existing) {
    const g = await tx.dataCenterGrant.create({
      data: { userId: order.userId, categoryKeys: [], governorateKeys: [], leadLimit: null, source: "PACKAGE", tier, orderId: order.id, grantedById: actorId, note: "من الباقة" },
    })
    await audit(g.id, "DATA_CENTER_PLAN_GRANT")
    return g
  }
  if (existing.revokedAt) return existing
  const nextTier = grantTier(existing) === "FULL" || tier === "FULL" ? "FULL" : "BASIC"
  const adminActive = grantSource(existing) === "ADMIN" && grantState(existing) === "ACTIVE"
  const g = await tx.dataCenterGrant.update({
    where: { id: existing.id },
    data: adminActive
      ? { tier: nextTier }
      : { tier: nextTier, source: "PACKAGE", orderId: order.id, categoryKeys: [], governorateKeys: [], leadLimit: null, expiresAt: null },
  })
  await audit(g.id, "DATA_CENTER_PLAN_UPGRADE")
  return g
}
