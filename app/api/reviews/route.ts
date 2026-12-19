import { NextResponse } from "next/server"
import { prisma } from "@/server/db"
import { json, requireUser, route } from "@/server/http"
import { AppError } from "@/server/errors"
import { PHOTO_CT } from "@/server/reviews/public"
import { MAX_REVIEW_AUDIO, MAX_REVIEW_PHOTO, reviewInput, reviewState, submitReview, type ReviewFile } from "@/server/reviews/service"
import { signedUrl } from "@/server/storage"

/**
 * GET ?media=<id>&kind=photo|audio (public): the file of an APPROVED review
 * with publish consent, as a redirect to a fresh short-lived signed URL.
 * Without ?media: can the signed-in customer leave a review?
 */
export const GET = route(async (req) => {
  const q = new URL(req.url).searchParams
  const media = q.get("media")
  if (media !== null) {
    const kind = q.get("kind")
    if (!/^[a-f0-9]{24}$/i.test(media) || (kind !== "photo" && kind !== "audio")) throw new AppError("NOT_FOUND", "الملف مش موجود")
    const r = await prisma.customerReview.findUnique({ where: { id: media }, select: { status: true, consentPublish: true, photoKey: true, audioKey: true, audioType: true } })
    const key = kind === "photo" ? r?.photoKey : r?.audioKey
    if (!r || r.status !== "APPROVED" || !r.consentPublish || !key) throw new AppError("NOT_FOUND", "الملف مش موجود")
    const contentType = kind === "photo" ? PHOTO_CT[key.split(".").pop() ?? ""] : (r.audioType ?? undefined)
    const res = NextResponse.redirect(await signedUrl(key, { ttlSeconds: 900, inline: true, contentType }), 302)
    res.headers.set("Cache-Control", "no-store")
    return res
  }
  const user = await requireUser()
  return json(await reviewState(user.id))
})

async function fileOf(form: FormData, name: string, max: number): Promise<ReviewFile | null> {
  const f = form.get(name)
  if (!f || typeof f === "string" || f.size === 0) return null
  if (f.size > max) throw new AppError("INVALID_FILE", "الملف كبير جدًا")
  return { buffer: Buffer.from(await f.arrayBuffer()), type: f.type }
}

/**
 * Submit a review (multipart: rating, quote, name, title?, company?, consent,
 * audio?, photo?). Without consent it is kept as private feedback. Nothing is
 * shown on the site until an admin approves it.
 */
export const POST = route(
  async (req) => {
    const user = await requireUser()
    const len = Number(req.headers.get("content-length") ?? 0)
    if (len > MAX_REVIEW_AUDIO + MAX_REVIEW_PHOTO + 100_000) throw new AppError("INVALID_FILE", "الملفات كبيرة جدًا")
    let form: FormData
    try {
      form = await req.formData()
    } catch {
      throw new AppError("VALIDATION_FAILED", "البيانات ناقصة")
    }
    const text = (k: string) => {
      const v = form.get(k)
      return typeof v === "string" ? v : undefined
    }
    const input = reviewInput.parse({ rating: text("rating"), quote: text("quote"), name: text("name"), title: text("title"), company: text("company"), consent: text("consent") })
    const [audio, photo] = await Promise.all([fileOf(form, "audio", MAX_REVIEW_AUDIO), fileOf(form, "photo", MAX_REVIEW_PHOTO)])
    const r = await submitReview(user.id, input, { audio, photo })
    return json({ review: { id: r.id, status: r.status } }, 201)
  },
  { rateLimit: { limit: 5, windowSeconds: 3600 } },
)
