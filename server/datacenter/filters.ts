import { z } from "zod"
import type { Prisma } from "@prisma/client"
import { CATEGORIES, getCategory } from "../taxonomy/categories"
import { normalizeName } from "../normalize/arabic"

/**
 * Data center (docs/DATA_CENTER.md): the shared database of every business
 * any campaign has found. These helpers are pure — they turn a filter or a
 * grant into a Prisma `where`, so admin browsing, customer browsing and
 * "take leads" all filter the same way.
 */

const key = z.string().trim().max(64).regex(/^[a-z0-9_-]+$/)
const bool = z.enum(["true", "false"]).optional()

export const ACTIVITY_STATES = ["high_confidence", "medium_confidence", "uncertain", "needs_review", "confirmed_closed"] as const
export const DC_SORTS = ["newest", "rating", "reviews", "name"] as const
export const DC_STATUSES = ["ACTIVE", "CLOSED", "SUPPRESSED"] as const

export const dcFilterSchema = z.object({
  q: z.string().trim().max(80).optional(),
  group: key.optional(),
  categoryKey: key.optional(),
  governorateKey: key.optional(),
  cityKey: key.optional(),
  activity: z.enum(ACTIVITY_STATES).optional(),
  hasPhone: bool,
  hasWebsite: bool,
  hasEmail: bool,
  minRating: z.coerce.number().min(0).max(5).optional(),
  minReviews: z.coerce.number().int().min(0).max(100000).optional(),
  // Admin only (ignored for customers).
  source: key.optional(),
  status: z.enum(DC_STATUSES).optional(),
  sort: z.enum(DC_SORTS).default("newest"),
})
export type DcFilter = z.infer<typeof dcFilterSchema>

export const dcPageSchema = dcFilterSchema.extend({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(50),
})

/** A type and its sub-types (picking «مطاعم» also finds «مطاعم مشويات»). */
export function categoryFamily(categoryKey: string): string[] {
  return [categoryKey, ...CATEGORIES.filter((c) => c.parent === categoryKey).map((c) => c.key)]
}

export function groupCategories(groupKey: string): string[] {
  return CATEGORIES.filter((c) => c.group === groupKey).map((c) => c.key)
}

/** Filter → where. `admin` unlocks the source/status filters. */
export function filterWhere(f: Partial<DcFilter>, { admin = false } = {}): Prisma.BusinessWhereInput[] {
  const and: Prisma.BusinessWhereInput[] = []
  if (f.q) {
    const n = normalizeName(f.q)
    and.push({ OR: [{ displayName: { contains: f.q, mode: "insensitive" } }, ...(n ? [{ normalizedName: { contains: n } }] : [])] })
  }
  if (f.categoryKey) and.push({ categoryKey: { in: categoryFamily(f.categoryKey) } })
  else if (f.group) and.push({ categoryKey: { in: groupCategories(f.group) } })
  if (f.governorateKey) and.push({ governorateKey: f.governorateKey })
  if (f.cityKey) and.push({ cityKey: f.cityKey })
  if (f.activity) and.push({ activityConfidence: f.activity })
  if (f.hasPhone === "true") and.push({ phones: { isEmpty: false } })
  if (f.hasPhone === "false") and.push({ phones: { isEmpty: true } })
  if (f.hasWebsite === "true") and.push({ website: { not: null } })
  if (f.hasWebsite === "false") and.push({ OR: [{ website: null }, { website: { isSet: false } }] })
  if (f.hasEmail === "true") and.push({ emails: { isEmpty: false } })
  if (f.hasEmail === "false") and.push({ emails: { isEmpty: true } })
  if (f.minRating) and.push({ sourceRating: { gte: f.minRating } })
  if (f.minReviews) and.push({ sourceReviewCount: { gte: f.minReviews } })
  if (admin && f.source) and.push({ primarySource: f.source })
  if (admin && f.status) and.push({ status: f.status })
  return and
}

export function sortOrder(sort: DcFilter["sort"] | undefined): Prisma.BusinessOrderByWithRelationInput[] {
  switch (sort) {
    case "rating":
      return [{ sourceRating: "desc" }, { sourceReviewCount: "desc" }, { id: "desc" }]
    case "reviews":
      return [{ sourceReviewCount: "desc" }, { id: "desc" }]
    case "name":
      return [{ normalizedName: "asc" }, { id: "asc" }]
    default:
      return [{ createdAt: "desc" }, { id: "desc" }]
  }
}

// ------------------------------ Grants ------------------------------

export interface GrantLike {
  categoryKeys: string[]
  governorateKeys: string[]
  leadLimit: number | null
  leadsTaken: number
  expiresAt: Date | null
  revokedAt: Date | null
}

export type GrantState = "ACTIVE" | "EXHAUSTED" | "EXPIRED" | "REVOKED"

export function grantState(g: GrantLike, now = new Date()): GrantState {
  if (g.revokedAt) return "REVOKED"
  if (g.expiresAt && g.expiresAt.getTime() <= now.getTime()) return "EXPIRED"
  if (g.leadLimit != null && g.leadsTaken >= g.leadLimit) return "EXHAUSTED"
  return "ACTIVE"
}

/** Leads still available under the grant (null = unlimited). */
export function grantRemaining(g: GrantLike): number | null {
  return g.leadLimit == null ? null : Math.max(0, g.leadLimit - g.leadsTaken)
}

/** What the grant lets the customer see (empty list = everything). */
export function scopeWhere(g: Pick<GrantLike, "categoryKeys" | "governorateKeys">): Prisma.BusinessWhereInput[] {
  const and: Prisma.BusinessWhereInput[] = []
  if (g.categoryKeys.length) and.push({ categoryKey: { in: [...new Set(g.categoryKeys.flatMap(categoryFamily))] } })
  if (g.governorateKeys.length) and.push({ governorateKey: { in: g.governorateKeys } })
  return and
}

/** A customer filter must stay inside the grant: out-of-scope picks are dropped. */
export function clampToScope(f: Partial<DcFilter>, g: Pick<GrantLike, "categoryKeys" | "governorateKeys">): Partial<DcFilter> {
  const out = { ...f, source: undefined, status: undefined }
  if (g.governorateKeys.length && out.governorateKey && !g.governorateKeys.includes(out.governorateKey)) {
    out.governorateKey = undefined
    out.cityKey = undefined
  }
  if (g.categoryKeys.length && out.categoryKey) {
    const allowed = new Set(g.categoryKeys.flatMap(categoryFamily))
    if (!allowed.has(out.categoryKey)) out.categoryKey = undefined
  }
  return out
}

// ------------------------------ Plan tiers ------------------------------

export type GrantTier = "BASIC" | "FULL"
export type GrantSource = "ADMIN" | "PACKAGE"

/** Admin grants made before tiers existed keep full access. */
export function grantTier(g: { tier?: string | null }): GrantTier {
  return g.tier === "BASIC" ? "BASIC" : "FULL"
}

export function grantSource(g: { source?: string | null }): GrantSource {
  return g.source === "PACKAGE" ? "PACKAGE" : "ADMIN"
}

/**
 * BASIC (باقة النمو) searches by name, type and area; FULL (باقة التوسع)
 * adds the advanced filters and sorts. Advanced filters are dropped, never errors.
 */
export function clampToTier(f: Partial<DcFilter>, tier: GrantTier): Partial<DcFilter> {
  if (tier === "FULL") return f
  return { q: f.q, group: f.group, categoryKey: f.categoryKey, governorateKey: f.governorateKey, sort: f.sort === "name" ? "name" : "newest" }
}

/** «مطاعم · الجيزة» — the campaign name for leads taken from the data center. */
export function takenCampaignName(categoryKeys: (string | null)[], govNames: string[]): string {
  const types = [...new Set(categoryKeys.filter(Boolean) as string[])]
  const typeLabel = types.length === 1 ? getCategory(types[0])?.ar ?? "شركات" : types.length ? "أنواع مختلفة" : "شركات"
  const govs = [...new Set(govNames)]
  const govLabel = govs.length === 1 ? govs[0] : govs.length ? "أكتر من محافظة" : "مصر"
  return `مركز البيانات · ${typeLabel} · ${govLabel}`
}
