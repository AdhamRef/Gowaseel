import type { CustomerReview } from "@prisma/client"
import { z } from "zod"
import { isUniqueViolation, prisma } from "../db"
import { AppError } from "../errors"
import { logger } from "../logger"
import { deleteObject, putObject, randomKey } from "../storage"

/**
 * Customer reviews (landing social proof). Only a customer who BOUGHT a package
 * (an approved payment order) and received clients from a real, non-demo
 * campaign can leave one, so the «اشترى باقة» badge is always true. One per user. A review
 * is shown on the site only after an admin approves it, and only with the
 * customer's explicit consent — without consent it is private feedback.
 */

export const REVIEW_STATUSES = ["PENDING", "APPROVED", "REJECTED", "PRIVATE"] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const MAX_REVIEW_AUDIO = 2_000_000
export const MAX_REVIEW_PHOTO = 2_000_000

const AUDIO_TYPES: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/mpeg": "mp3",
}
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }

/** "audio/webm;codecs=opus" → "audio/webm". */
export function baseType(t: string): string {
  return t.split(";")[0].trim().toLowerCase()
}

export const reviewInput = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  quote: z.string().trim().min(5, "اكتب جملة على الأقل").max(400),
  name: z.string().trim().min(2).max(80),
  title: z.string().trim().max(80).optional().transform((v) => v || null),
  company: z.string().trim().max(80).optional().transform((v) => v || null),
  consent: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => v === true || v === "true"),
})
export type ReviewInput = z.infer<typeof reviewInput>

/**
 * The delivered campaign that makes a user eligible (null = not eligible yet).
 * Needs a real purchase: free credits (admin grants, library grants, course
 * credits, the trial) and demo-data runs do not count.
 */
export async function eligibleJob(userId: string): Promise<{ id: string } | null> {
  const [order, job] = await Promise.all([
    prisma.paymentOrder.findFirst({ where: { userId, status: "APPROVED", kind: "CREDITS" }, select: { id: true } }),
    prisma.searchJob.findFirst({
      where: { userId, mode: "PAID", isDemo: false, status: { in: ["COMPLETED", "PARTIAL"] }, fulfilledCount: { gt: 0 } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    }),
  ])
  return order && job ? job : null
}

export async function reviewState(userId: string): Promise<{ eligible: boolean; reviewed: boolean }> {
  const [job, existing] = await Promise.all([eligibleJob(userId), prisma.customerReview.findUnique({ where: { userId }, select: { id: true } })])
  return { eligible: !!job, reviewed: !!existing }
}

export interface ReviewFile {
  buffer: Buffer
  type: string
}

/** Status a new review starts in: no consent → private feedback that is never shown. */
export function initialStatus(consent: boolean): ReviewStatus {
  return consent ? "PENDING" : "PRIVATE"
}

export async function submitReview(userId: string, input: ReviewInput, files: { audio?: ReviewFile | null; photo?: ReviewFile | null }): Promise<CustomerReview> {
  const job = await eligibleJob(userId)
  if (!job) throw new AppError("FORBIDDEN", "تقدر تكتب رأيك بعد ما تستلم أول حملة مدفوعة")
  if (await prisma.customerReview.findUnique({ where: { userId }, select: { id: true } })) throw new AppError("CONFLICT", "إنت بعت رأيك قبل كده. شكرًا ليك!")

  // Check both files before storing anything, so a rejected request leaves nothing behind.
  const audio = files.audio ? checkFile(files.audio, AUDIO_TYPES, MAX_REVIEW_AUDIO, "نوع الملف الصوتي مش مدعوم", "الرسالة الصوتية أكبر من 2 ميجا") : null
  const photo = files.photo ? checkFile(files.photo, PHOTO_TYPES, MAX_REVIEW_PHOTO, "الصورة لازم تكون JPG أو PNG أو WebP", "الصورة أكبر من 2 ميجا") : null
  const audioKey = audio ? randomKey("reviews", audio.ext) : null
  const photoKey = photo ? randomKey("reviews", photo.ext) : null
  const stored: string[] = []
  try {
    if (audio && audioKey) {
      await putObject(audioKey, audio.buffer, audio.type)
      stored.push(audioKey)
    }
    if (photo && photoKey) {
      await putObject(photoKey, photo.buffer, photo.type)
      stored.push(photoKey)
    }
    return await createReview(userId, job.id, input, { audioKey, audioType: audio?.type ?? null, photoKey })
  } catch (e) {
    await Promise.all(stored.map((k) => deleteObject(k).catch((err) => logger.warn({ err: err instanceof Error ? err.message : err, key: k }, "review file cleanup failed"))))
    // Two submissions at once: the second hits the one-review-per-user index.
    if (isUniqueViolation(e)) throw new AppError("CONFLICT", "إنت بعت رأيك قبل كده. شكرًا ليك!")
    throw e
  }
}

function checkFile(f: ReviewFile, types: Record<string, string>, max: number, typeMsg: string, sizeMsg: string) {
  const type = baseType(f.type)
  const ext = types[type]
  if (!ext) throw new AppError("INVALID_FILE", typeMsg)
  if (f.buffer.length > max) throw new AppError("INVALID_FILE", sizeMsg)
  return { buffer: f.buffer, type, ext }
}

function createReview(userId: string, jobId: string, input: ReviewInput, keys: { audioKey: string | null; audioType: string | null; photoKey: string | null }) {
  const { audioKey, audioType, photoKey } = keys
  return prisma.customerReview.create({
    data: {
      userId,
      jobId,
      rating: input.rating,
      quote: input.quote,
      name: input.name,
      title: input.title,
      company: input.company,
      audioKey,
      audioType,
      photoKey,
      consentPublish: input.consent,
      consentAt: input.consent ? new Date() : null,
      status: initialStatus(input.consent),
    },
  })
}

/** Admin moderation: approving needs consent, and a transcript when there is a voice note (accessibility). */
export function approvalProblem(r: Pick<CustomerReview, "consentPublish" | "audioKey">, transcript: string | null | undefined): string | null {
  if (!r.consentPublish) return "العميل ماوافقش على النشر"
  if (r.audioKey && !transcript?.trim()) return "اكتب نص الرسالة الصوتية الأول"
  return null
}

export async function moderateReview(adminId: string, id: string, status: ReviewStatus, transcript?: string | null): Promise<CustomerReview> {
  const r = await prisma.customerReview.findUnique({ where: { id } })
  if (!r) throw new AppError("NOT_FOUND", "الرأي مش موجود")
  const t = transcript === undefined ? r.transcript : transcript?.trim() || null
  if (status === "APPROVED") {
    const problem = approvalProblem(r, t)
    if (problem) throw new AppError("VALIDATION_FAILED", problem)
  }
  if (status === "PENDING" && !r.consentPublish) throw new AppError("VALIDATION_FAILED", "العميل ماوافقش على النشر")
  return prisma.customerReview.update({ where: { id }, data: { status, transcript: t, reviewedAt: new Date(), reviewedById: adminId } })
}
