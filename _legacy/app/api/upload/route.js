import { NextResponse } from "next/server"
import { randomBytes } from "crypto"
import { getServerSession } from "next-auth"
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3"
import { authOptions } from "@/lib/auth"

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
})

const MAX_BYTES = 20 * 1024 * 1024

// Staff-only upload. Previously unauthenticated with a client-chosen key,
// which allowed anyone to overwrite any object in the bucket.
export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !["ADMIN", "OPERATOR"].includes(session.user.role)) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get("file")

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File too large" }, { status: 413 })
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Server-generated key: user input never becomes the object path.
    const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin"
    const fileName = `staff-uploads/${Date.now()}-${randomBytes(8).toString("hex")}.${ext}`

    // Upload to AWS S3
    const uploadCommand = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: fileName,
      Body: buffer,
      ContentType: file.type || "application/octet-stream",
    })

    await s3Client.send(uploadCommand)

    const publicUrl = `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`

    return NextResponse.json({
      success: true,
      url: publicUrl,
      fileName: fileName,
    })
  } catch (error) {
    console.error("Upload error:", error)
    return NextResponse.json({ error: "Upload failed" }, { status: 500 })
  }
}
