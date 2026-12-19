import type { CustomerReview } from "@prisma/client"
import type { Testimonial } from "@/content/social-proof"
import { prisma } from "../db"
import { logger } from "../logger"

/** A review as the landing page shows it. `verified` = left by a paying customer through the app. */
export interface ReviewView extends Testimonial {
  rating?: number
  verified?: boolean
  /** Placeholder shown only in preview mode (lib/public/proof-preview.ts). */
  mock?: boolean
}

export const PHOTO_CT: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" }

/**
 * Stable media URL for an approved review. GET /api/reviews?media=…&kind=…
 * re-checks approval and consent on every request and redirects to a fresh
 * signed URL, so the page never holds a link that expires.
 */
export function reviewMediaUrl(id: string, kind: "photo" | "audio"): string {
  return `/api/reviews?media=${encodeURIComponent(id)}&kind=${kind}`
}

/** Only approved reviews WITH publish consent, and audio only with its written text. Pure, for tests. */
export function toReviewView(r: CustomerReview, urls: { photo?: string | null; audio?: string | null }): ReviewView | null {
  if (r.status !== "APPROVED" || !r.consentPublish) return null
  const audio = r.audioKey && urls.audio && r.transcript?.trim() ? { src: urls.audio, transcript: r.transcript.trim() } : undefined
  return {
    id: `review-${r.id}`,
    name: r.name,
    title: r.title ?? "",
    company: r.company ?? undefined,
    photo: urls.photo ?? undefined,
    quote: r.quote,
    audio,
    consent: `in-app ${r.consentAt?.toISOString().slice(0, 10) ?? ""}`.trim(),
    rating: r.rating,
    verified: true,
  }
}

/**
 * Approved, consented reviews for the landing page (newest first). Files go
 * through reviewMediaUrl (approval is re-checked on every request).
 * Never throws: the page must render even if the database is unavailable.
 */
export async function approvedTestimonials(limit = 9): Promise<ReviewView[]> {
  try {
    const rows = await prisma.customerReview.findMany({ where: { status: "APPROVED", consentPublish: true }, orderBy: { reviewedAt: "desc" }, take: limit })
    return rows
      .map((r) => toReviewView(r, { photo: r.photoKey ? reviewMediaUrl(r.id, "photo") : null, audio: r.audioKey ? reviewMediaUrl(r.id, "audio") : null }))
      .filter((v): v is ReviewView => !!v)
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : err }, "approved reviews unavailable")
    return []
  }
}
