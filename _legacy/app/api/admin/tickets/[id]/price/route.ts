import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !([Role.ADMIN, Role.OPERATOR] as Role[]).includes(session.user.role)) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const { priceQuoted } = await request.json()

    if (!priceQuoted || priceQuoted <= 0) {
      return NextResponse.json({ error: "السعر يجب أن يكون أكبر من صفر" }, { status: 400 })
    }

    const ticket = await prisma.ticket.update({
      where: { id: params.id },
      data: { priceQuoted },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        entity: "ticket",
        entityId: ticket.id,
        action: "price_updated",
        byUserId: session.user.id,
        ticketId: params.id,
        meta: { priceQuoted },
      },
    })

    return NextResponse.json({ message: "تم تحديث السعر بنجاح", ticket })
  } catch (error) {
    console.error("Update price error:", error)
    return NextResponse.json({ error: "حدث خطأ في تحديث السعر" }, { status: 500 })
  }
}
