import ExcelJS from "exceljs"
import { sourceLabel } from "../search/results"
import { z } from "zod"
import { prisma } from "../db"
import { AppError } from "../errors"
import { getConfig } from "../config/adminConfig"
import { enforceRateLimit } from "../ratelimit"
import { putObject, randomKey, signedUrl } from "../storage"
import { displayPhone } from "../normalize/phone"
import { getCategory } from "../taxonomy/categories"
import { geoLabel } from "../taxonomy/geo"
import { guardFormula, toCsv } from "./escape"
import { writeAudit } from "../audit"
import { trackServer } from "../analytics/ingest"
import { ACTIVITY_LABEL, TIER_LABEL } from "@/content/copy/quality"

export const exportRequestSchema = z.object({ format: z.enum(["CSV", "XLSX"]).default("CSV") })

const HEADERS = [
  "الاسم", "التصنيف", "المنطقة", "العنوان", "رابط الموقع على الخريطة", "التليفون", "الموقع", "الإيميل", "نوع البيانات", "تاريخ الجلب", "تاريخ التسليم",
  // Gomexo's three separate validation scores (rules, not probabilities).
  "الثقة إن النشاط شغال", "مجموعة الثقة", "المطابقة للاستهداف (من 100)", "قابلية التواصل (من 100)",
  "الفرصة المقترحة", "ليه الشركة دي", "الخدمة المقترحة", "رسالة واتساب مقترحة", "تصنيف الأدلة", "حالة التواصل", "بيانات تجريبية",
]

const STATUS_AR: Record<string, string> = { NEW: "جديد", SAVED: "محفوظ", CONTACTED: "اتواصلت", INTERESTED: "مهتم", NOT_INTERESTED: "مش مهتم" }

/**
 * Package entitlement: when the customer's most recent approved package
 * disallows export, exports are refused (checked server-side).
 */
export async function assertExportAllowed(userId: string) {
  const last = await prisma.paymentOrder.findFirst({ where: { userId, kind: "CREDITS", status: "APPROVED" }, orderBy: { approvedAt: "desc" }, select: { itemSnapshot: true } })
  const snap = last?.itemSnapshot as { exportAllowed?: boolean } | null | undefined
  if (snap?.exportAllowed === false) throw new AppError("EXPORT_NOT_ALLOWED", "باقتك الحالية مش شاملة التصدير.")
}

/** A Google Maps search link from the stored coordinates (no Google content is stored or copied). */
export function mapsLink(b: { lat: number | null; lng: number | null }) {
  if (b.lat == null || b.lng == null || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) return ""
  return `https://www.google.com/maps/search/?api=1&query=${b.lat.toFixed(6)},${b.lng.toFixed(6)}`
}

function evidenceClass(evidence: unknown) {
  if (!Array.isArray(evidence) || !evidence.length) return ""
  const types = new Set((evidence as { evidenceType?: string }[]).map((e) => e.evidenceType))
  if (types.has("OBSERVED") && types.has("INDUSTRY_INFERENCE")) return "معلومات ملحوظة + استنتاج من طبيعة النشاط"
  return types.has("OBSERVED") ? "معلومات ملحوظة" : "استنتاج من طبيعة النشاط"
}

/**
 * Build an export with ONLY records the user has paid for/unlocked and only
 * the fields whose evidence permits EXPORT and has not expired. Records whose
 * source forbids export are excluded and counted, never silently included.
 */
export async function createExport(userId: string, source: { jobId?: string; listId?: string }, format: "CSV" | "XLSX") {
  const cfg = await getConfig("search")
  await assertExportAllowed(userId)
  await enforceRateLimit(`export:${userId}`, cfg.maxExportsPerUserPerDay, 86400)

  let resultIds: string[] = []
  if (source.jobId) {
    const job = await prisma.searchJob.findUnique({ where: { id: source.jobId } })
    if (!job || job.userId !== userId) throw new AppError("NOT_FOUND", "البحث غير موجود")
    const rows = await prisma.searchResult.findMany({ where: { searchJobId: job.id, userId, visibility: "UNLOCKED" }, select: { id: true }, take: 10_000 })
    resultIds = rows.map((r) => r.id)
  } else if (source.listId) {
    const list = await prisma.savedList.findUnique({ where: { id: source.listId } })
    if (!list || list.userId !== userId) throw new AppError("NOT_FOUND", "القائمة غير موجودة")
    const items = await prisma.savedListItem.findMany({ where: { listId: list.id, userId }, select: { searchResultId: true }, take: 10_000 })
    resultIds = items.map((i) => i.searchResultId)
  } else {
    throw new AppError("VALIDATION_FAILED", "حدد بحث أو قائمة")
  }

  const results = await prisma.searchResult.findMany({
    where: { id: { in: resultIds }, userId, visibility: "UNLOCKED" },
    include: { business: true },
    orderBy: { position: "asc" },
  })
  const businessIds = results.map((r) => r.businessId)
  const now = new Date()
  const evidence = await prisma.businessEvidence.findMany({
    where: { businessId: { in: businessIds }, permittedUses: { has: "EXPORT" }, OR: [{ expiresAt: null }, { expiresAt: { isSet: false } }, { expiresAt: { gt: now } }] },
    select: { businessId: true, field: true, value: true },
  })
  const allowed = new Set(evidence.map((e) => `${e.businessId}|${e.field}|${e.value}`))
  // AI output was generated for THIS customer; include it as-is (only what exists).
  const insights = await prisma.opportunityInsight.findMany({
    where: { userId, searchJobId: { in: [...new Set(results.map((r) => r.searchJobId))] }, businessId: { in: businessIds } },
  })
  const insightOf = new Map(insights.map((i) => [`${i.searchJobId}:${i.businessId}`, i]))
  const can = (bid: string, field: string, value: string | null) => !!value && allowed.has(`${bid}|${field}|${value}`)

  const rows: string[][] = []
  const included: string[] = []
  let excluded = 0
  for (const r of results) {
    const b = r.business
    if (b.status === "SUPPRESSED" || !b.exportAllowed || !can(b.id, "name", b.displayName)) {
      excluded++
      continue
    }
    included.push(r.id)
    rows.push([
      b.displayName,
      can(b.id, "category", b.categoryKey) ? getCategory(b.categoryKey)?.ar ?? "" : "",
      geoLabel(b),
      can(b.id, "address", b.address) ? b.address ?? "" : "",
      mapsLink(b),
      b.phones.filter((p) => can(b.id, "phone", p)).map((p) => (p.startsWith("DEMO-") ? `تجريبي-${p.slice(5)}` : displayPhone(p))).join(" | "),
      can(b.id, "website", b.website) ? b.website ?? "" : "",
      b.emails.filter((e) => can(b.id, "email", e)).join(" | "),
      sourceLabel(b.primarySource),
      // When Gomexo fetched the record — not a verification of the business.
      b.lastCheckedAt.toISOString().slice(0, 10),
      r.deliveredAt.toISOString().slice(0, 10),
      r.activityConfidence ? ACTIVITY_LABEL[r.activityConfidence]?.label ?? r.activityConfidence : "",
      r.qualityTier === "PRIMARY" || r.qualityTier === "LOWER_CONFIDENCE" ? TIER_LABEL[r.qualityTier] : "",
      r.matchScore != null ? String(r.matchScore) : "",
      r.contactabilityScore != null ? String(r.contactabilityScore) : "",
      ...(() => {
        const i = insightOf.get(`${r.searchJobId}:${r.businessId}`)
        return i
          ? [i.opportunityAngle, i.relevanceReason, i.suggestedService, i.whatsappEdited ?? i.whatsappMessage, evidenceClass(i.evidence)]
          : ["", "", "", "", ""]
      })(),
      STATUS_AR[r.prospectStatus ?? "NEW"] ?? "",
      b.isDemo ? "نعم — بيانات وهمية" : "لا",
    ])
  }

  const ext = format === "CSV" ? "csv" : "xlsx"
  const contentType = format === "CSV" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  let body: Buffer
  if (format === "CSV") {
    body = Buffer.from(toCsv(HEADERS, rows), "utf8")
  } else {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet("Gomexo", { views: [{ rightToLeft: true }] })
    ws.addRow(HEADERS)
    for (const row of rows) ws.addRow(row.map(guardFormula))
    ws.getRow(1).font = { bold: true }
    body = Buffer.from(await wb.xlsx.writeBuffer())
  }
  const storageKey = randomKey("exports", ext)
  await putObject(storageKey, body, contentType)
  const exp = await prisma.exportJob.create({
    data: {
      userId, searchJobId: source.jobId, listId: source.listId, format, status: "READY", storageKey,
      rowCount: rows.length, excludedCount: excluded, includedResultIds: included,
      expiresAt: new Date(now.getTime() + cfg.exportExpiryHours * 3600_000), completedAt: now,
    },
  })
  await writeAudit({ actorId: userId, entity: "ExportJob", entityId: exp.id, action: "EXPORT_CREATED", meta: { rows: rows.length, excluded, format } })
  // Funnel: the customer's first export with rows (exactly once per user).
  if (rows.length > 0) await trackServer("first_export_completed", { userId, dedupeKey: `first_export_completed:${userId}`, props: { format, rows: rows.length } })
  return exp
}

export async function getExportDownload(userId: string, exportId: string) {
  if (!/^[a-f0-9]{24}$/.test(exportId)) throw new AppError("NOT_FOUND", "الملف غير موجود")
  const exp = await prisma.exportJob.findUnique({ where: { id: exportId } })
  if (!exp || exp.userId !== userId) throw new AppError("NOT_FOUND", "الملف غير موجود")
  if (exp.status !== "READY" || !exp.storageKey) throw new AppError("NOT_FOUND", "الملف مش جاهز")
  if (exp.expiresAt < new Date()) throw new AppError("EXPIRED", "رابط الملف انتهى. اعمل تصدير جديد.")
  const filename = `gowasel-export-${exp.id}.${exp.format === "CSV" ? "csv" : "xlsx"}`
  const contentType = exp.format === "CSV" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  const url = await signedUrl(exp.storageKey, { ttlSeconds: 300, filename, contentType })
  return { export: exp, url }
}
