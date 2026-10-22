import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { readFile } from "fs/promises"
import { join } from "path"

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const ticket = await prisma.ticket.findFirst({
      where: {
        id: params.id,
        OR: [
          { clientId: session.user.id }, // Client can download their own
          { assignedToId: session.user.id }, // Assigned operator can download
        ],
      },
    })

    if (!ticket) {
      return NextResponse.json({ error: "الطلب غير موجود أو غير مصرح لك بالوصول إليه" }, { status: 404 })
    }

    // Only allow download if ticket is delivered and paid
    if (ticket.status !== "DELIVERED") {
      return NextResponse.json({ error: "الملف غير متاح للتحميل بعد" }, { status: 403 })
    }

    if (!ticket.finalFileUrl) {
      return NextResponse.json({ error: "الملف النهائي غير متوفر" }, { status: 404 })
    }

    // Extract filename from URL
    const filename = ticket.finalFileUrl.split("/").pop()
    if (!filename) {
      return NextResponse.json({ error: "اسم الملف غير صحيح" }, { status: 400 })
    }

    const filepath = join(process.cwd(), "uploads", filename)

    try {
      const fileBuffer = await readFile(filepath)

      // Create audit log for download
      await prisma.auditLog.create({
        data: {
          entity: "ticket",
          entityId: ticket.id,
          action: "final_downloaded",
          byUserId: session.user.id,
          ticketId: ticket.id,
          meta: { filename },
        },
      })

      return new NextResponse(new Uint8Array(fileBuffer), {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="leads_${ticket.title.replace(/[^a-zA-Z0-9]/g, "_")}.csv"`,
        },
      })
    } catch (error) {
      return NextResponse.json({ error: "الملف غير موجود" }, { status: 404 })
    }
  } catch (error) {
    console.error("Download final error:", error)
    return NextResponse.json({ error: "حدث خطأ في تحميل الملف" }, { status: 500 })
  }
}
