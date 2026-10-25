import { randomUUID } from "crypto"
import type { Prisma } from "@prisma/client"
import { prisma, isUniqueViolation } from "../db"
import type { FieldRights, PermittedUse, ProviderRuntimeConfig } from "../providers/types"
import type { NormalizedBusiness } from "./normalize"
import { completenessOf, coverageScore } from "./qualify"
import { resolveIdentity, type IdentityCandidate } from "./identity"

/**
 * Effective permitted uses for content from a provider: the admin's rights
 * review governs, narrowed by hard adapter limits for display-restricted
 * sources (e.g. Google Places can never be exported/resold).
 */
export function effectiveUses(config: ProviderRuntimeConfig, rights: FieldRights): PermittedUse[] {
  let uses = [...config.permittedUses]
  if (rights.displayRestricted) uses = uses.filter((u) => rights.contentUses.includes(u))
  if (config.rightsStatus === "RESTRICTED") uses = uses.filter((u) => u === "DISPLAY")
  if (config.isDemo) uses = rights.contentUses
  return [...new Set(uses)]
}

const CANDIDATE_SELECT = {
  id: true, displayName: true, categoryKey: true, governorateKey: true, cityKey: true, districtKey: true,
  lat: true, lng: true, phones: true, domain: true,
} as const

export interface PersistResult {
  businessId: string
  isNew: boolean
  matchedBy: "EXTERNAL_ID" | "IDENTITY" | null
  /** Ambiguous match sent to admin review: probably the same business. */
  reviewCandidateId?: string
}

export async function persistBusiness(args: {
  nb: NormalizedBusiness
  config: ProviderRuntimeConfig
  rights: FieldRights
  jobId: string | null
  isDemo: boolean
  retentionDays: number
}): Promise<PersistResult> {
  const { nb, config, rights, jobId, isDemo } = args
  const uses = effectiveUses(config, rights)
  const now = new Date()
  const retentionDays = rights.contentRetentionDays ?? args.retentionDays
  const freshUntil = new Date(now.getTime() + Math.min(config.freshnessDays, retentionDays) * 86400_000)
  const expiresAt = new Date(now.getTime() + retentionDays * 86400_000)

  // 1) Reliable external identifier.
  if (nb.externalId) {
    const ext = await prisma.businessExternalId.findUnique({
      where: { source_externalId: { source: config.adapterKey, externalId: nb.externalId } },
    })
    if (ext) {
      await refreshBusiness(ext.businessId, nb, config, uses, jobId, freshUntil, expiresAt)
      return { businessId: ext.businessId, isNew: false, matchedBy: "EXTERNAL_ID" }
    }
  }

  // 2) Multi-signal candidate matching.
  const or: Prisma.BusinessWhereInput[] = []
  if (nb.domain) or.push({ domain: nb.domain })
  if (nb.phones.length) or.push({ phones: { hasSome: nb.phones } })
  if (nb.normalizedName) or.push({ normalizedName: nb.normalizedName, governorateKey: nb.geo.governorateKey })
  const candidates: IdentityCandidate[] = or.length
    ? await prisma.business.findMany({ where: { isDemo, status: { in: ["ACTIVE", "CLOSED"] }, OR: or }, select: CANDIDATE_SELECT, take: 25 })
    : []
  const decision = resolveIdentity(
    {
      displayName: nb.displayName, categoryKey: nb.categoryKey, governorateKey: nb.geo.governorateKey,
      cityKey: nb.geo.cityKey, districtKey: nb.geo.districtKey, lat: nb.lat, lng: nb.lng, phones: nb.phones, domain: nb.domain,
    },
    candidates,
  )
  if (decision.action === "MATCH") {
    await linkExternalId(decision.businessId, nb, config)
    await refreshBusiness(decision.businessId, nb, config, uses, jobId, freshUntil, expiresAt)
    return { businessId: decision.businessId, isNew: false, matchedBy: "IDENTITY" }
  }

  // 3) New business.
  const completeness = completenessOf({ ...nb, governorateKey: nb.geo.governorateKey })
  const created = await prisma.business.create({
    data: {
      uid: randomUUID(),
      displayName: nb.displayName,
      normalizedName: nb.normalizedName,
      categoryKey: nb.categoryKey,
      rawCategories: nb.rawCategories,
      governorateKey: nb.geo.governorateKey,
      cityKey: nb.geo.cityKey,
      districtKey: nb.geo.districtKey,
      address: nb.address,
      lat: nb.lat,
      lng: nb.lng,
      website: nb.website,
      domain: nb.domain,
      phones: nb.phones,
      emails: nb.emails,
      socialLinks: nb.socialLinks,
      coverageScore: coverageScore(completeness),
      primarySource: config.adapterKey,
      exportAllowed: uses.includes("EXPORT"),
      reuseAllowed: uses.includes("REUSE"),
      displayRestricted: rights.displayRestricted,
      isDemo,
      status: nb.closed ? "CLOSED" : "ACTIVE",
      lastCheckedAt: now,
      freshUntil,
    },
  })
  const linked = await linkExternalId(created.id, nb, config)
  if (linked && linked !== created.id) {
    // Lost a race with a concurrent worker that created the same external id.
    await prisma.business.update({ where: { id: created.id }, data: { status: "MERGED", mergedIntoId: linked } })
    await refreshBusiness(linked, nb, config, uses, jobId, freshUntil, expiresAt)
    return { businessId: linked, isNew: false, matchedBy: "EXTERNAL_ID" }
  }
  await writeIdentifiers(created.id, nb, config.adapterKey)
  await writeEvidence(created.id, nb, config, uses, jobId, expiresAt)
  if (decision.action === "NEW_WITH_REVIEW") {
    await prisma.businessMergeCandidate
      .create({
        data: {
          existingBusinessId: decision.candidateId, incomingBusinessId: created.id, score: decision.score,
          signals: decision.signals as Prisma.InputJsonValue, searchJobId: jobId,
        },
      })
      .catch((e) => {
        if (!isUniqueViolation(e)) throw e
      })
  }
  return {
    businessId: created.id, isNew: true, matchedBy: null,
    ...(decision.action === "NEW_WITH_REVIEW" ? { reviewCandidateId: decision.candidateId } : {}),
  }
}

/** Returns the business id that owns the external id (may differ under races). */
async function linkExternalId(businessId: string, nb: NormalizedBusiness, config: ProviderRuntimeConfig): Promise<string | null> {
  if (!nb.externalId) return null
  try {
    await prisma.businessExternalId.create({ data: { source: config.adapterKey, externalId: nb.externalId, businessId } })
    return businessId
  } catch (e) {
    if (!isUniqueViolation(e)) throw e
    const ext = await prisma.businessExternalId.findUnique({
      where: { source_externalId: { source: config.adapterKey, externalId: nb.externalId } },
    })
    return ext?.businessId ?? businessId
  }
}

async function writeIdentifiers(businessId: string, nb: NormalizedBusiness, source: string) {
  const rows = [
    ...nb.phones.map((value) => ({ businessId, kind: "PHONE", value, source, confidence: 0.6 })),
    ...(nb.domain ? [{ businessId, kind: "DOMAIN", value: nb.domain, source, confidence: 0.6 }] : []),
  ]
  for (const r of rows) {
    await prisma.businessIdentifier.create({ data: r }).catch((e) => {
      if (!isUniqueViolation(e)) throw e
    })
  }
}

async function writeEvidence(
  businessId: string, nb: NormalizedBusiness, config: ProviderRuntimeConfig, uses: PermittedUse[], jobId: string | null, expiresAt: Date,
) {
  const fields: [string, string | null][] = [
    ["name", nb.displayName],
    ["category", nb.categoryKey],
    ["address", nb.address],
    ["website", nb.website],
    ["geo", [nb.geo.governorateKey, nb.geo.cityKey, nb.geo.districtKey].join("/")],
    ...(nb.lat !== null && nb.lng !== null ? ([["coordinates", `${nb.lat},${nb.lng}`]] as [string, string][]) : []),
    ...nb.phones.map((p) => ["phone", p] as [string, string]),
    ...nb.emails.map((e) => ["email", e] as [string, string]),
    // Source attributes, as the source reported them (not a Gowasel verification).
    ...(nb.attributes.rating != null ? ([["source_rating", String(nb.attributes.rating)]] as [string, string][]) : []),
    ...(nb.attributes.reviewCount != null ? ([["source_review_count", String(nb.attributes.reviewCount)]] as [string, string][]) : []),
    ...(nb.attributes.businessStatus ? ([["source_business_status", nb.attributes.businessStatus]] as [string, string][]) : []),
    ...(nb.attributes.verified != null ? ([["source_owner_claimed", String(nb.attributes.verified)]] as [string, string][]) : []),
  ]
  const data = fields
    .filter(([, v]) => !!v)
    .map(([field, value]) => ({
      businessId, field, value, source: config.adapterKey, sourceRef: nb.externalId, confidence: field === "geo" && nb.geoFromQuery ? 0.3 : 0.7,
      permittedUses: uses, expiresAt, searchJobId: jobId,
      rightsNote: `provider=${config.key} rights=${config.rightsStatus} v${config.configVersion}`,
    }))
  if (data.length) await prisma.businessEvidence.createMany({ data })
}

async function refreshBusiness(
  businessId: string, nb: NormalizedBusiness, config: ProviderRuntimeConfig, uses: PermittedUse[], jobId: string | null, freshUntil: Date, expiresAt: Date,
) {
  const existing = await prisma.business.findUnique({ where: { id: businessId } })
  if (!existing) return
  // Content from a non-reusable source must not leak into a reusable record.
  const canFill = uses.includes("DISPLAY") && (!existing.reuseAllowed || uses.includes("REUSE"))
  const data: Prisma.BusinessUpdateInput = { lastCheckedAt: new Date() }
  // Per-field evidence still decides which values may be exported.
  if (uses.includes("EXPORT") && !existing.exportAllowed) data.exportAllowed = true
  if (canFill) {
    if (!existing.website && nb.website) {
      data.website = nb.website
      data.domain = nb.domain
    }
    if (!existing.address && nb.address) data.address = nb.address
    if (existing.lat === null && nb.lat !== null) {
      data.lat = nb.lat
      data.lng = nb.lng
    }
    const phones = [...new Set([...existing.phones, ...nb.phones])].slice(0, 5)
    if (phones.length !== existing.phones.length) data.phones = phones
    const emails = [...new Set([...existing.emails, ...nb.emails])].slice(0, 5)
    if (emails.length !== existing.emails.length) data.emails = emails
    if (!existing.categoryKey && nb.categoryKey) data.categoryKey = nb.categoryKey
    if (!existing.freshUntil || existing.freshUntil < freshUntil) data.freshUntil = freshUntil
    if (nb.closed) data.status = "CLOSED"
    // A current "operational" report reopens a record closed earlier.
    else if (nb.attributes.businessStatus === "OPERATIONAL" && existing.status === "CLOSED") data.status = "ACTIVE"
    const merged = {
      displayName: existing.displayName,
      categoryKey: (data.categoryKey as string | undefined) ?? existing.categoryKey,
      address: (data.address as string | undefined) ?? existing.address,
      phones: (data.phones as string[] | undefined) ?? existing.phones,
      website: (data.website as string | undefined) ?? existing.website,
      emails: (data.emails as string[] | undefined) ?? existing.emails,
      lat: (data.lat as number | undefined) ?? existing.lat,
      lng: (data.lng as number | undefined) ?? existing.lng,
      governorateKey: existing.governorateKey,
    }
    data.coverageScore = coverageScore(completenessOf(merged))
  }
  await prisma.business.update({ where: { id: businessId }, data })
  await writeIdentifiers(businessId, nb, config.adapterKey)
  await writeEvidence(businessId, nb, config, uses, jobId, expiresAt)
}
