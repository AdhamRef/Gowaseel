import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Role, TicketStatus } from "@prisma/client"

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !([Role.ADMIN, Role.OPERATOR] as Role[]).includes(session.user.role)) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const { status } = await request.json()

    if (!Object.values(TicketStatus).includes(status)) {
      return NextResponse.json({ error: "حالة غير صحيحة" }, { status: 400 })
    }

    const ticket = await prisma.ticket.update({
      where: { id: params.id },
      data: { status },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        entity: "ticket",
        entityId: ticket.id,
        action: "status_updated",
        byUserId: session.user.id,
        ticketId: params.id,
        meta: { status },
      },
    })

    return NextResponse.json({ message: "تم تحديث الحالة بنجاح", ticket })
  } catch (error) {
    console.error("Update status error:", error)
    return NextResponse.json({ error: "حدث خطأ في تحديث الحالة" }, { status: 500 })
  }
}
