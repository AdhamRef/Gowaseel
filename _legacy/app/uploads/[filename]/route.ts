import { type NextRequest, NextResponse } from "next/server"
import { readFile } from "fs/promises"
import { join } from "path"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// Serves delivered ticket CSVs. Requires sign-in and ticket ownership (or
// staff role) — previously these files were downloadable by anyone.
export async function GET(request: NextRequest, { params }: { params: Promise<{ filename: string }> }) {
  try {
    const { filename } = await params

    // Basic security check - only allow CSV files and prevent directory traversal
    if (!/^[a-f0-9]{24}_(sample|final)_\d+\.csv$/.test(filename)) {
      return NextResponse.json({ error: "اسم ملف غير صحيح" }, { status: 400 })
    }

    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }
    const ticketId = filename.slice(0, 24)
    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { clientId: true } })
    const isStaff = session.user.role === "ADMIN" || session.user.role === "OPERATOR"
    if (!ticket || (!isStaff && ticket.clientId !== session.user.id)) {
      return NextResponse.json({ error: "الملف غير موجود" }, { status: 404 })
    }

    const filepath = join(process.cwd(), "uploads", filename)

    try {
      const fileBuffer = await readFile(filepath)

      return new NextResponse(new Uint8Array(fileBuffer), {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "private, no-store",
        },
      })
    } catch {
      return NextResponse.json({ error: "الملف غير موجود" }, { status: 404 })
    }
  } catch (error) {
    console.error("File serve error:", error)
    return NextResponse.json({ error: "حدث خطأ في تحميل الملف" }, { status: 500 })
  }
}
