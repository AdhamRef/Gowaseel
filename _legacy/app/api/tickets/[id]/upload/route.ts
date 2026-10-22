import { NextResponse } from "next/server"
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3"
import { PrismaClient } from "@prisma/client"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

const prisma = new PrismaClient()

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
})

export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: ticketId } = params
    if (!ticketId) {
      return NextResponse.json({ error: "Ticket ID is required" }, { status: 400 })
    }

    // Verify ticket exists and user has permission
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { client: true }
    })

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
    }

    // Check permissions (admin, operator, or ticket owner)
    const isAuthorized = 
      session.user.role === "ADMIN" || 
      session.user.role === "OPERATOR" ||
      ticket.clientId === session.user.id

    if (!isAuthorized) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get("file") as File
    const type = formData.get("type") as string // "sample" or "final"

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    if (!["sample", "final"].includes(type)) {
      return NextResponse.json({ error: "Invalid file type" }, { status: 400 })
    }

    // Generate unique filename
    const timestamp = Date.now()
    const fileExtension = file.name.split('.').pop()
    const fileName = `tickets/${ticketId}/${type}-${timestamp}.${fileExtension}`

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Upload to AWS S3
    const uploadCommand = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME!,
      Key: fileName,
      Body: buffer,
      ContentType: file.type,
      Metadata: {
        ticketId: ticketId,
        fileType: type,
        originalName: file.name,
        uploadedBy: session.user.id
      }
    })

    await s3Client.send(uploadCommand)

    // Construct the public URL
    const fileUrl = `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`

    // Update ticket with file URL
    const updateData: any = type === "sample" 
      ? { sampleFileUrl: fileUrl }
      : { finalFileUrl: fileUrl }

    // Also update status if needed
    if (type === "sample" && ticket.status === "IN_DISCUSSION") {
      updateData.status = "SAMPLE_SENT"
    } else if (type === "final" && ticket.status === "PAID") {
      updateData.status = "DELIVERED"
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id: ticketId },
      data: updateData
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        entity: "Ticket",
        entityId: ticketId,
        action: `${type.toUpperCase()}_FILE_UPLOADED`,
        meta: {
          fileName: file.name,
          fileSize: file.size,
          fileUrl: fileUrl
        },
        byUserId: session.user.id,
        ticketId: ticketId
      }
    })

    // Create note about file upload
    await prisma.note.create({
      data: {
        text: `تم رفع ${type === "sample" ? "العينة المجانية" : "الملف النهائي"}: ${file.name}`,
        ticketId: ticketId,
        userId: session.user.id
      }
    })

    return NextResponse.json({
      success: true,
      url: fileUrl,
      fileName: file.name,
      type: type,
      ticket: updatedTicket
    })

  } catch (error: any) {
    console.error("Upload error:", error)
    return NextResponse.json({ 
      error: "Upload failed", 
      details: error.message 
    }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}