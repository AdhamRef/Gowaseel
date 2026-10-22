import { NextResponse } from "next/server"
import { getObject, verifyLocalToken } from "@/server/storage"
import { errorResponse, route } from "@/server/http"

/** Local-storage download endpoint. The HMAC-signed, expiring token IS the authorization. */
export const GET = route(async (req) => {
  const t = verifyLocalToken(req.nextUrl.searchParams)
  if (!t) return NextResponse.json({ error: { code: "EXPIRED", message: "الرابط انتهى أو غير صالح" } }, { status: 403 })
  try {
    const body = await getObject(t.key)
    const headers: Record<string, string> = {
      "Content-Type": t.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    }
    if (t.filename) headers["Content-Disposition"] = `${t.inline ? "inline" : "attachment"}; filename="${t.filename.replace(/[^\w.-]/g, "_")}"`
    return new NextResponse(new Uint8Array(body), { headers })
  } catch (e) {
    return errorResponse(e)
  }
})
