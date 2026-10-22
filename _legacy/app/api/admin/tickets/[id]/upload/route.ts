import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
// import { validateCSVFile, parseCSVRow } from "@/lib/csv-utils"
// import { sendEmail, emailTemplates } from "@/lib/email"

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !([Role.ADMIN, Role.OPERATOR] as Role[]).includes(session.user.role)) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File
    const type = formData.get("type") as string

    if (!file) {
      return NextResponse.json({ error: "لم يتم اختيار ملف" }, { status: 400 })
    }

    if (!["sample", "final"].includes(type)) {
      return NextResponse.json({ error: "نوع الملف غير صحيح" }, { status: 400 })
    }

    // Validate file
    // const validation = await validateCSVFile(file)
    // if (!validation.isValid) {
    //   return NextResponse.json({ error: validation.error }, { status: 400 })
    // }

    // Check if ticket exists
    const ticket = await prisma.ticket.findUnique({
      where: { id: params.id },
      include: {
        client: true,
      },
    })

    if (!ticket) {
      return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 })
    }

    // Create uploads directory if it doesn't exist
    const uploadsDir = join(process.cwd(), "uploads")
    try {
      await mkdir(uploadsDir, { recursive: true })
    } catch (error) {
      // Directory might already exist
    }

    // Generate unique filename
    const timestamp = Date.now()
    const filename = `${params.id}_${type}_${timestamp}.csv`
    const filepath = join(uploadsDir, filename)

    // Save file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filepath, buffer)

    // Parse and validate CSV content
    const text = buffer.toString("utf-8")
    const lines = text.split("\n").filter((line) => line.trim())
    const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""))

    const validRows = 0
    const invalidRows = 0

    // for (let i = 1; i < lines.length; i++) {
    //   const row = lines[i].split(",").map((cell) => cell.trim().replace(/"/g, ""))
    //   const parsedRow = parseCSVRow(row, headers)
    //   if (parsedRow) {
    //     validRows++
    //   } else {
    //     invalidRows++
    //   }
    // }

    // Update ticket with file URL and status
    const fileUrl = `/uploads/${filename}`
    const updateData =
      type === "sample"
        ? { sampleFileUrl: fileUrl, status: "SAMPLE_SENT" as const }
        : { finalFileUrl: fileUrl, status: "DELIVERED" as const }

    const updatedTicket = await prisma.ticket.update({
      where: { id: params.id },
      data: updateData,
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        entity: "ticket",
        entityId: params.id,
        action: `${type}_file_uploaded`,
        byUserId: session.user.id,
        ticketId: params.id,
        meta: {
          filename,
          fileSize: file.size,
          validRows,
          invalidRows,
        },
      },
    })

    // try {
    //   if (type === "sample") {
    //     const template = emailTemplates.sampleUploaded(ticket.client.name || "العميل", ticket.title, ticket.id)
    //     await sendEmail({
    //       to: ticket.client.email,
    //       ...template,
    //     })
    //   } else if (type === "final") {
    //     const template = emailTemplates.finalDelivered(ticket.client.name || "العميل", ticket.title, ticket.id)
    //     await sendEmail({
    //       to: ticket.client.email,
    //       ...template,
    //     })
    //   }
    // } catch (emailError) {
    //   console.error("Email sending failed:", emailError)
    //   // Don't fail the request if email fails
    // }

    return NextResponse.json({
      message: `تم رفع ${type === "sample" ? "العينة" : "الملف النهائي"} بنجاح`,
      filename,
      validRows,
      invalidRows,
    })
  } catch (error) {
    console.error("File upload error:", error)
    return NextResponse.json({ error: "حدث خطأ في رفع الملف" }, { status: 500 })
  }
}
