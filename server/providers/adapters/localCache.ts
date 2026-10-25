import type { Prisma } from "@prisma/client"
import { prisma } from "../../db"
import type { DiscoveryProvider, ProviderPage } from "../types"
import { CACHE_REUSABLE_SOURCES } from "../sources"

/**
 * Local licensed database / permitted cache. Serves Business records we
 * already hold ONLY when their rights permit reuse (reuseAllowed — set from
 * evidence with REUSE permission, e.g. owner-imported licensed data) and they
 * are within the freshness window. Zero vendor cost.
 */
export const localCacheProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "local_cache",
    pricing: { model: "FREE", summary: "Gowasel's own database — no vendor cost." },
    displayName: "Gowasel licensed DB / permitted cache",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["all fields whose evidence permits reuse"],
    maxPageSize: 200,
    supportsPaging: true,
    requiresCredentials: false,
    credentialEnvVars: [],
    rightsSummary: "Only records whose provenance permits REUSE and that are within freshness. Restricted third-party content is never re-served.",
    defaultRights: {
      contentUses: ["DISPLAY", "EXPORT", "REUSE", "CACHE"],
      identifierUses: ["DISPLAY", "EXPORT", "REUSE", "CACHE"],
      contentRetentionDays: null,
      displayRestricted: false,
    },
  },

  async search(input): Promise<ProviderPage> {
    const q = input.query
    const where: Prisma.BusinessWhereInput = {
      status: "ACTIVE",
      reuseAllowed: true,
      isDemo: input.isDemoJob,
      // Only active sources: records from retired providers (e.g. Yellow Pages) are never re-served.
      primarySource: { in: input.isDemoJob ? ["demo"] : [...CACHE_REUSABLE_SOURCES] },
      governorateKey: q.governorateKey,
      OR: [{ freshUntil: null }, { freshUntil: { isSet: false } }, { freshUntil: { gt: new Date() } }],
    }
    if (q.cityKey) where.cityKey = q.cityKey
    if (q.districtKey) where.districtKey = q.districtKey
    if (q.categoryKey) where.categoryKey = q.categoryKey
    else if (q.keywordsNormalized) where.normalizedName = { contains: q.keywordsNormalized }
    if (q.requirePhone) where.phones = { isEmpty: false }
    if (q.requireWebsite) where.website = { not: null }
    if (input.cursor) where.id = { gt: input.cursor }

    const rows = await prisma.business.findMany({
      where,
      orderBy: { id: "asc" },
      take: input.limit,
      select: { id: true },
    })
    return {
      items: [],
      cachedBusinessIds: rows.map((r) => r.id),
      nextCursor: rows.length === input.limit ? rows[rows.length - 1].id : null,
      usage: { requests: 0, queries: 0, runs: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0, vendorReportedCost: 0 },
    }
  },

  async healthCheck() {
    const started = Date.now()
    await prisma.business.count({ where: { reuseAllowed: true } })
    return { ok: true, message: "database reachable", latencyMs: Date.now() - started }
  },
}
