import { z } from "zod"
import { prisma } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"
import { getConfig } from "../config/adminConfig"
import { resolveCategory } from "../taxonomy/categories"
import { GOVERNORATES, resolveGeoFromText } from "../taxonomy/geo"
import { findSuppressed } from "../suppression"
import type { FieldRights, PermittedUse, ProviderRuntimeConfig } from "../providers/types"
import type { CanonicalQuery } from "../search/query"
import { normalizeRaw } from "./normalize"
import { qualify } from "./qualify"
import { persistBusiness } from "./persist"

/**
 * Owner-supplied / licensed data import. The admin must declare the legal
 * basis and permitted uses; those uses are recorded as field evidence and
 * drive what the local_cache provider may re-serve and what may be exported.
 */

export const importSchema = z.object({
  csv: z.string().min(1).max(5_000_000),
  licenseDeclaration: z.string().trim().min(10).max(1000),
  permittedUses: z.array(z.enum(["DISPLAY", "EXPORT", "REUSE", "CACHE"])).min(1),
  retentionDays: z.number().int().min(1).max(3650),
  defaultGovernorateKey: z.string().max(64).optional(),
})

/** Minimal RFC-4180 CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  const s = text.replace(/^﻿/, "")
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ",") {
      row.push(field)
      field = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else field += c
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((x) => x.trim()))
}

const HEADER_ALIASES: Record<string, string[]> = {
  name: ["name", "الاسم", "اسم النشاط"],
  category: ["category", "التصنيف", "النشاط"],
  governorate: ["governorate", "المحافظة"],
  city: ["city", "المدينة"],
  district: ["district", "الحي", "المنطقة"],
  address: ["address", "العنوان"],
  phone: ["phone", "التليفون", "الموبايل", "رقم التليفون"],
  website: ["website", "الموقع"],
  email: ["email", "الإيميل", "البريد"],
  externalId: ["id", "external_id", "الكود"],
}

export async function importLicensedBusinesses(actor: { id: string; role: string }, input: unknown) {
  if (actor.role !== "ADMIN") throw new AppError("FORBIDDEN", "للأدمن فقط")
  const d = importSchema.parse(input)
  const rows = parseCsv(d.csv)
  if (rows.length < 2) throw new AppError("VALIDATION_FAILED", "الملف فاضي")
  if (rows.length > 20_001) throw new AppError("VALIDATION_FAILED", "الحد الأقصى 20,000 صف في المرة")
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const col = (k: string) => header.findIndex((h) => HEADER_ALIASES[k].map((a) => a.toLowerCase()).includes(h))
  const idx = Object.fromEntries(Object.keys(HEADER_ALIASES).map((k) => [k, col(k)])) as Record<string, number>
  if (idx.name < 0) throw new AppError("VALIDATION_FAILED", "عمود الاسم (name) مطلوب")

  const cfg = await getConfig("search")
  const config: ProviderRuntimeConfig = {
    key: "owner_import", adapterKey: "owner_import", name: "Owner import", isDemo: false,
    permittedUses: d.permittedUses as PermittedUse[], rightsStatus: "APPROVED", currency: "EGP", costModel: {}, fxRateToEgp: 1,
    maxRecordsPerRequest: 0, rateLimitPerMinute: 0, timeoutMs: 0, retryCount: 0, dailySpendCapEgp: 0, monthlySpendCapEgp: 0,
    maxSpendPerJobEgp: 0, freshnessDays: d.retentionDays, requiredFields: [], configVersion: 1,
  }
  const rights: FieldRights = { contentUses: d.permittedUses as PermittedUse[], identifierUses: d.permittedUses as PermittedUse[], contentRetentionDays: d.retentionDays, displayRestricted: false }
  const batchId = `import-${Date.now()}`
  const stats = { rows: rows.length - 1, created: 0, matched: 0, rejected: 0, suppressed: 0, noGeo: 0 }
  const get = (r: string[], k: string) => (idx[k] >= 0 ? r[idx[k]]?.trim() || null : null)

  for (const r of rows.slice(1)) {
    const name = get(r, "name")
    if (!name) {
      stats.rejected++
      continue
    }
    const geoText = [get(r, "district"), get(r, "city"), get(r, "governorate"), get(r, "address")].filter(Boolean).join(" ")
    const geo = resolveGeoFromText(geoText)
    const governorateKey = geo.governorateKey ?? (d.defaultGovernorateKey && GOVERNORATES.some((g) => g.key === d.defaultGovernorateKey) ? d.defaultGovernorateKey : null)
    if (!governorateKey) {
      stats.noGeo++
      continue
    }
    const categoryText = get(r, "category")
    const query: CanonicalQuery = {
      intent: "BUSINESS", categoryKey: resolveCategory(categoryText), keywords: null, keywordsNormalized: null,
      governorateKey, cityKey: geo.cityKey, districtKey: geo.districtKey, requirePhone: false, requireWebsite: false,
    }
    const nb = normalizeRaw(
      {
        externalId: get(r, "externalId"), name, categories: categoryText ? [categoryText] : [], address: get(r, "address") ?? (geoText || null),
        lat: null, lng: null, phones: (get(r, "phone") ?? "").split(/[|;/]/).filter(Boolean), website: get(r, "website"),
        emails: (get(r, "email") ?? "").split(/[|;]/).filter(Boolean), socialLinks: [],
      },
      query,
      { isDemo: false },
    )
    const sup = await findSuppressed([{ phones: nb.phones, domain: nb.domain, emails: nb.emails }])
    if (sup.size) {
      stats.suppressed++
      continue
    }
    if (!qualify({ ...nb, governorateKey: nb.geo.governorateKey }, { anyOf: cfg.qualificationAnyOf, requirePhone: false, requireWebsite: false, minCoverageScore: 0, providerRequiredFields: [] }).qualified) {
      stats.rejected++
      continue
    }
    const res = await persistBusiness({ nb, config, rights, jobId: null, isDemo: false, retentionDays: d.retentionDays })
    if (res.isNew) stats.created++
    else stats.matched++
  }
  await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "BusinessImport", entityId: batchId, action: "LICENSED_IMPORT", meta: { ...stats, permittedUses: d.permittedUses, licenseDeclaration: d.licenseDeclaration, retentionDays: d.retentionDays } })
  return { batchId, ...stats }
}

/** Admin decision on an ambiguous identity match. */
export async function decideMergeCandidate(actor: { id: string; role: string }, candidateId: string, decision: "MERGED" | "KEPT_DISTINCT") {
  const c = await prisma.businessMergeCandidate.findUnique({ where: { id: candidateId } })
  if (!c || c.status !== "PENDING") throw new AppError("NOT_FOUND", "الحالة غير موجودة أو اتراجعت")
  if (decision === "MERGED") {
    await prisma.searchResult.findMany({ where: { businessId: c.incomingBusinessId } }).then(async (rs) => {
      for (const r of rs) {
        const clash = await prisma.searchResult.findUnique({ where: { searchJobId_businessId: { searchJobId: r.searchJobId, businessId: c.existingBusinessId } } })
        if (!clash) await prisma.searchResult.update({ where: { id: r.id }, data: { businessId: c.existingBusinessId } })
      }
    })
    await prisma.businessExternalId.updateMany({ where: { businessId: c.incomingBusinessId }, data: { businessId: c.existingBusinessId } })
    await prisma.businessEvidence.updateMany({ where: { businessId: c.incomingBusinessId }, data: { businessId: c.existingBusinessId } })
    await prisma.business.update({ where: { id: c.incomingBusinessId }, data: { status: "MERGED", mergedIntoId: c.existingBusinessId } })
  }
  await prisma.businessMergeCandidate.update({ where: { id: candidateId }, data: { status: decision, reviewedById: actor.id, reviewedAt: new Date() } })
  await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "BusinessMergeCandidate", entityId: candidateId, action: `MERGE_${decision}` })
}
