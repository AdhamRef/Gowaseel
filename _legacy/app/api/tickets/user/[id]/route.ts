// app/api/tickets/user/[id]/route.ts

import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const userId = params.id

    // تأكد أن المستخدم يطلب بياناته الخاصة أو أنه أدمن
    if (session.user.id !== userId && session.user.role !== Role.ADMIN && session.user.role !== Role.OPERATOR) {
      return NextResponse.json({ error: "غير مصرح بالوصول لهذه البيانات" }, { status: 403 })
    }

    const tickets = await prisma.ticket.findMany({
      where: { clientId: userId },
      include: { 
        client: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            company: true,
            position: true,
            industry: true,
          }
        },
        payments: true 
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(tickets)
  } catch (error) {
    console.error("Get user tickets error:", error)
    return NextResponse.json({ error: "حدث خطأ في جلب التذاكر" }, { status: 500 })
  }
}