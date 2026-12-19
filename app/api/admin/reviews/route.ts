import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { signedUrl } from "@/server/storage"
import { REVIEW_STATUSES, moderateReview } from "@/server/reviews/service"

const PHOTO_CT: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" }

/** Reviews by status, with short-lived links to their photo and voice note. */
export const GET = route(async (req) => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const status = z.enum(REVIEW_STATUSES).default("PENDING").parse(req.nextUrl.searchParams.get("status") ?? undefined)
  const rows = await prisma.customerReview.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 100 })
  const items = await Promise.all(
    rows.map(async (r) => ({
      ...r,
      photoUrl: r.photoKey ? await signedUrl(r.photoKey, { ttlSeconds: 900, inline: true, contentType: PHOTO_CT[r.photoKey.split(".").pop() ?? ""] }) : null,
      audioUrl: r.audioKey ? await signedUrl(r.audioKey, { ttlSeconds: 900, inline: true, contentType: r.audioType ?? undefined }) : null,
    })),
  )
  return json({ items })
})

/** Approve / reject / reopen a review and set its voice-note transcript. ADMIN only. */
export const PATCH = route(async (req) => {
  const admin = await requireAdminUser(["ADMIN"])
  const b = z
    .object({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      status: z.enum(REVIEW_STATUSES),
      transcript: z.string().max(2000).nullable().optional(),
    })
    .parse(await req.json().catch(() => ({})))
  const r = await moderateReview(admin.id, b.id, b.status, b.transcript)
  return json({ item: { id: r.id, status: r.status } })
})
