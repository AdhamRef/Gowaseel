import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { writeAudit } from "@/server/audit"
import { AppError } from "@/server/errors"

const pkg = z.object({
  key: z.string().regex(/^[a-z0-9-]{2,40}$/),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).optional().nullable(),
  priceMinor: z.number().int().min(100).max(100_000_000),
  credits: z.number().int().min(1).max(1_000_000),
  aiInsights: z.number().int().min(0).max(1_000_000).default(0),
  deepResearch: z.number().int().min(0).max(100_000).default(0),
  exportAllowed: z.boolean().default(true),
  // Plan perks (server/payments/perks.ts).
  tagline: z.string().trim().max(120).optional().nullable(),
  featured: z.boolean().default(false),
  compareAtCredits: z.number().int().min(1).max(1_000_000).optional().nullable(),
  offerEndsAt: z.coerce.date().optional().nullable(),
  libraryAccess: z.enum(["NONE", "BASIC", "FULL"]).default("NONE"),
  replacementGuarantee: z.boolean().default(false),
  prioritySupport: z.boolean().default(false),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
})

export const GET = route(async () => {
  await requireAdminUser()
  return json({ items: await prisma.creditPackage.findMany({ orderBy: { sortOrder: "asc" } }) })
})

export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  const data = pkg.parse(await req.json().catch(() => ({})))
  const p = await prisma.creditPackage.create({ data: { ...data, currency: "EGP" } })
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "CreditPackage", entityId: p.id, action: "PACKAGE_CREATED", meta: data })
  return json({ package: p }, 201)
})

/** Edits affect NEW orders only; existing orders keep their snapshot. */
export const PATCH = route(async (req) => {
  const admin = await requireAdminUser()
  const b = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/), patch: pkg.partial().omit({ key: true }) }).parse(await req.json().catch(() => ({})))
  const before = await prisma.creditPackage.findUnique({ where: { id: b.id } })
  if (!before) throw new AppError("NOT_FOUND", "الباقة غير موجودة")
  const p = await prisma.creditPackage.update({ where: { id: b.id }, data: b.patch })
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "CreditPackage", entityId: p.id, action: "PACKAGE_UPDATED", meta: { before: { priceMinor: before.priceMinor, credits: before.credits, enabled: before.enabled }, patch: b.patch } })
  return json({ package: p })
})
