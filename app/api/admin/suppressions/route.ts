import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { addSuppression, suppressionKinds } from "@/server/suppression"

export const GET = route(async () => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const [entries, optOutRequests] = await Promise.all([
    prisma.suppressionEntry.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.contactMessage.findMany({ where: { topic: { in: ["OPT_OUT", "PRIVACY"] }, status: "OPEN" }, orderBy: { createdAt: "desc" }, take: 100 }),
  ])
  return json({ entries, optOutRequests })
})

const body = z.object({
  kind: z.enum(suppressionKinds),
  value: z.string().trim().min(3).max(200),
  reason: z.string().trim().max(500).optional(),
  contactMessageId: z.string().regex(/^[a-f0-9]{24}$/).optional(),
})

/** Add an opt-out: matching businesses are suppressed and never delivered again. */
export const POST = route(async (req) => {
  const admin = await requireAdminUser(["ADMIN", "OPERATOR"])
  const b = body.parse(await req.json().catch(() => ({})))
  const res = await addSuppression({ kind: b.kind, value: b.value, reason: b.reason, source: b.contactMessageId ? "OPT_OUT_REQUEST" : "ADMIN", actor: admin })
  if (b.contactMessageId) await prisma.contactMessage.update({ where: { id: b.contactMessageId }, data: { status: "RESOLVED" } })
  return json(res, 201)
})
