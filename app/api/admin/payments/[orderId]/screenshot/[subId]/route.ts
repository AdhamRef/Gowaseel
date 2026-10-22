import { NextResponse } from "next/server"
import { requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { AppError } from "@/server/errors"
import { getObject } from "@/server/storage"
import { writeAudit } from "@/server/audit"

/**
 * Authenticated screenshot viewer: streamed only to ADMINs, never via a
 * public URL, never cached. Each view is audited.
 */
export const GET = route<{ orderId: string; subId: string }>(async (_req, { orderId, subId }) => {
  const admin = await requireAdminUser()
  if (!/^[a-f0-9]{24}$/.test(subId)) throw new AppError("NOT_FOUND", "غير موجود")
  const sub = await prisma.manualPaymentSubmission.findUnique({ where: { id: subId } })
  if (!sub || sub.orderId !== orderId) throw new AppError("NOT_FOUND", "غير موجود")
  if (sub.screenshotDeletedAt) throw new AppError("EXPIRED", "الصورة اتمسحت حسب سياسة الاحتفاظ")
  const body = await getObject(sub.screenshotStorageKey)
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "ManualPaymentSubmission", entityId: sub.id, action: "SCREENSHOT_VIEWED" })
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": sub.screenshotMime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Content-Disposition": "inline",
    },
  })
})
