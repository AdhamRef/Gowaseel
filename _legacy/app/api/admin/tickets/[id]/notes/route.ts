import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !([Role.ADMIN, Role.OPERATOR] as Role[]).includes(session.user.role)) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const { text } = await request.json()

    if (!text?.trim()) {
      return NextResponse.json({ error: "نص الملاحظة مطلوب" }, { status: 400 })
    }

    const note = await prisma.note.create({
      data: {
        text: text.trim(),
        ticketId: params.id,
        userId: session.user.id,
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        entity: "note",
        entityId: note.id,
        action: "created",
        byUserId: session.user.id,
        ticketId: params.id,
        meta: { text: text.trim() },
      },
    })

    return NextResponse.json({ message: "تم إضافة الملاحظة بنجاح", note }, { status: 201 })
  } catch (error) {
    console.error("Add note error:", error)
    return NextResponse.json({ error: "حدث خطأ في إضافة الملاحظة" }, { status: 500 })
  }
}
