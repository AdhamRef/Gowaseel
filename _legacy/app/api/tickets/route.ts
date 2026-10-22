// app/api/tickets/route.ts

import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

// Define the request body type based on your form data
interface TicketRequestData {
  title: string
  industry: string
  country: string
  cities: string[]
  details: string
  quantity?: number
  sampleFileUrl?: string
}

// ✅ GET: جلب كل التذاكر أو تذاكر العميل
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    let tickets
    if (session.user.role === Role.ADMIN || session.user.role === Role.OPERATOR) {
      tickets = await prisma.ticket.findMany({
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
          }
        },
        orderBy: { createdAt: "desc" },
      })
    } else {
      tickets = await prisma.ticket.findMany({
        where: { clientId: session.user.id },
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
          }
        },
        orderBy: { createdAt: "desc" },
      })
    }

    return NextResponse.json(tickets)
  } catch (error) {
    console.error("Get tickets error:", error)
    return NextResponse.json({ error: "حدث خطأ في جلب التذاكر" }, { status: 500 })
  }
}

// ✅ POST: إنشاء تذكرة جديدة
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const body: TicketRequestData = await request.json()
    const { title, industry, country, cities, details } = body

    if (!title || !industry || !country || !cities || cities.length === 0 || !details) {
      return NextResponse.json({ error: "كل الحقول الأساسية مطلوبة" }, { status: 400 })
    }

    // First, verify the user exists
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    })

    if (!user) {
      return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 })
    }

    const ticket = await prisma.ticket.create({
      data: {
        title,
        industry,
        country,
        cities,
        details,
        clientId: session.user.id,
      },
    })

    return NextResponse.json({
      message: "تم إنشاء الطلب بنجاح",
      ticket,
    })
  } catch (error) {
    console.error("Create ticket error:", error)
    return NextResponse.json({ error: "حدث خطأ في إنشاء الطلب" }, { status: 500 })
  }
}