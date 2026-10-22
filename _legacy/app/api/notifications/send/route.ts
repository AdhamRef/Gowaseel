// app/api/notifications/route.ts

import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"
import { sendEmail } from "@/lib/email"

export async function POST(request: NextRequest) {
  try {
    // ✅ تأكيد صلاحيات المستخدم
    const session = await getServerSession(authOptions)
    if (!session?.user || !([Role.ADMIN, Role.OPERATOR] as Role[]).includes(session.user.role)) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const { ticketId, type, customMessage } = await request.json()

    // ✅ التحقق من البيانات الأساسية
    if (!ticketId || !type) {
      return NextResponse.json(
        { error: "معرف الطلب ونوع الإشعار مطلوبان" },
        { status: 400 }
      )
    }

    // ✅ البحث عن التذكرة
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { client: true },
    })

    if (!ticket) {
      return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 })
    }

    let emailTemplate: { subject: string; html: string }

    // ✅ تجهيز الإيميل حسب النوع
    switch (type) {
      case "custom":
        emailTemplate = {
          subject: `تحديث على طلبك: ${ticket.title}`,
          html: `
            <h2>مرحباً ${ticket.client.name || "العميل"}،</h2>
            <p>${customMessage || "يوجد تحديث على طلبك"}</p>
            <p><strong>رقم الطلب:</strong> ${ticket.id}</p>
            <p><strong>عنوان الطلب:</strong> ${ticket.title}</p>
          `,
        }
        break

      case "payment_reminder":
        emailTemplate = {
          subject: `تذكير بالدفع - طلب: ${ticket.title}`,
          html: `
            <h2>مرحباً ${ticket.client.name || "العميل"}،</h2>
            <p><strong>تذكير:</strong> طلبك جاهز وفي انتظار الدفع.</p>
            <p><strong>رقم الطلب:</strong> ${ticket.id}</p>
            <p><strong>عنوان الطلب:</strong> ${ticket.title}</p>
            ${
              ticket.priceQuoted
                ? `<p><strong>المبلغ المطلوب:</strong> ${ticket.priceQuoted} جنيه</p>`
                : ""
            }
          `,
        }
        break

      default:
        return NextResponse.json({ error: "نوع إشعار غير صحيح" }, { status: 400 })
    }

    // ✅ إرسال الإيميل
    const success = await sendEmail({
      to: ticket.client.email,
      ...emailTemplate,
    })

    if (success) {
      // ✅ تسجيل عملية الإشعار
      await prisma.auditLog.create({
        data: {
          entity: "ticket",
          entityId: ticket.id,
          action: "notification_sent",
          byUserId: session.user.id,
          ticketId: ticket.id,
          meta: { type, customMessage },
        },
      })

      return NextResponse.json({ message: "تم إرسال الإشعار بنجاح" })
    } else {
      return NextResponse.json({ error: "فشل في إرسال الإشعار" }, { status: 500 })
    }
  } catch (error) {
    console.error("Send notification error:", error)
    return NextResponse.json(
      { error: "حدث خطأ في إرسال الإشعار" },
      { status: 500 }
    )
  }
}
