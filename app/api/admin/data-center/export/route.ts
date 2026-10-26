import { NextResponse } from "next/server"
import { clientIp, requireAdminUser, route } from "@/server/http"
import { writeAudit } from "@/server/audit"
import { adminExportRows } from "@/server/datacenter/service"
import { toCsv } from "@/server/exports/escape"
import { getCategory } from "@/server/taxonomy/categories"
import { getCity, getGovernorate } from "@/server/taxonomy/geo"

/** CSV of the current explorer filter (ADMIN only, capped, audit-logged). */
export const GET = route(
  async (req) => {
    const admin = await requireAdminUser()
    const query = Object.fromEntries(req.nextUrl.searchParams)
    const rows = await adminExportRows(query)
    await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "DataCenter", entityId: "export", action: "DATA_CENTER_EXPORT", meta: { rows: rows.length, filters: query }, ip: clientIp(req) })
    const csv = toCsv(
      ["الاسم", "النوع", "المحافظة", "المدينة", "العنوان", "التليفونات", "الموقع", "الإيميلات", "السوشيال", "التقييم", "عدد التقييمات", "الحالة", "المصدر", "اتضاف"],
      rows.map((b) => [
        b.displayName, getCategory(b.categoryKey)?.ar ?? b.rawCategories[0] ?? "", getGovernorate(b.governorateKey)?.ar ?? "", getCity(b.governorateKey, b.cityKey)?.ar ?? "",
        b.address, b.phones.join(" | "), b.website, b.emails.join(" | "), b.socialLinks.join(" | "), b.sourceRating, b.sourceReviewCount, b.status, b.primarySource,
        b.createdAt.toISOString().slice(0, 10),
      ]),
    )
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="gowasel-data-center-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    })
  },
  { rateLimit: { limit: 10, windowSeconds: 600 } },
)
