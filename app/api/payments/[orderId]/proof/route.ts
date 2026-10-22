import { clientIp, json, requireUser, route } from "@/server/http"
import { AppError } from "@/server/errors"
import { getOwnedOrder, presentOrderForUser, submitPaymentProof } from "@/server/payments/orders"

const MAX_UPLOAD = 15_000_000

/**
 * Upload a Vodafone Cash payment screenshot (multipart: file, senderNumber?,
 * customerReference?). Moves the order to PENDING_REVIEW. Grants NOTHING.
 */
export const POST = route<{ orderId: string }>(async (req, { orderId }) => {
  const user = await requireUser()
  const len = Number(req.headers.get("content-length") ?? 0)
  if (len > MAX_UPLOAD) throw new AppError("INVALID_FILE", "الملف كبير جدًا")
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    throw new AppError("VALIDATION_FAILED", "لازم ترفع صورة")
  }
  const file = form.get("file")
  if (!file || typeof file === "string") throw new AppError("VALIDATION_FAILED", "لازم ترفع صورة التحويل")
  if (file.size > MAX_UPLOAD) throw new AppError("INVALID_FILE", "الملف كبير جدًا")
  const buffer = Buffer.from(await file.arrayBuffer())
  const result = await submitPaymentProof(
    user.id,
    orderId,
    buffer,
    { senderNumber: (form.get("senderNumber") as string | null) || null, customerReference: (form.get("customerReference") as string | null) || null },
    clientIp(req),
  )
  return json({ submission: { version: result.version }, order: await presentOrderForUser(await getOwnedOrder(user.id, orderId)) }, 201)
})
