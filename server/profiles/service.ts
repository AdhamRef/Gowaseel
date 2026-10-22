import { z } from "zod"
import { prisma } from "../db"
import { AppError } from "../errors"
import { getCategory } from "../taxonomy/categories"
import { getGovernorate } from "../taxonomy/geo"
import { normalizeUrl } from "../normalize/url"

/** What the customer sells and who they target. Reused across campaigns. */

const text = (max: number) => z.string().trim().max(max)
const optText = (max: number) => text(max).optional().nullable().transform((v) => v || null)
const list = (max: number, each: number) => z.array(text(each).min(1)).max(max).default([])

export const businessProfileSchema = z.object({
  businessName: text(120).min(2, "اكتب اسم شركتك"),
  industry: optText(120),
  website: optText(300),
  description: optText(1500),
  services: list(10, 120),
  mainOffer: text(300).min(3, "اكتب الخدمة أو المنتج اللي عايز تجيبله عملاء"),
  idealCustomers: optText(800),
  targetCategories: list(10, 64),
  targetGovernorates: list(27, 64),
  targetCities: list(30, 64),
  notes: optText(1500),
  isDefault: z.boolean().optional(),
})
export type BusinessProfileInput = z.infer<typeof businessProfileSchema>

const MAX_PROFILES = 10

function clean(input: BusinessProfileInput) {
  const website = input.website ? normalizeUrl(input.website) : null
  if (input.website && !website) throw new AppError("VALIDATION_FAILED", "رابط الموقع مش صحيح")
  return {
    ...input,
    website,
    services: [...new Set(input.services)],
    targetCategories: [...new Set(input.targetCategories)].filter((k) => getCategory(k)),
    targetGovernorates: [...new Set(input.targetGovernorates)].filter((k) => getGovernorate(k)),
    targetCities: [...new Set(input.targetCities)],
  }
}

export async function listProfiles(userId: string) {
  return prisma.businessProfile.findMany({
    where: { userId, OR: [{ archivedAt: { isSet: false } }, { archivedAt: null }] },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  })
}

export async function getOwnedProfile(userId: string, id: string) {
  if (!/^[a-f0-9]{24}$/.test(id)) throw new AppError("NOT_FOUND", "ملف الشركة غير موجود")
  const p = await prisma.businessProfile.findUnique({ where: { id } })
  if (!p || p.userId !== userId || p.archivedAt) throw new AppError("NOT_FOUND", "ملف الشركة غير موجود")
  return p
}

export async function createProfile(userId: string, input: unknown) {
  const data = clean(businessProfileSchema.parse(input))
  const existing = await listProfiles(userId)
  if (existing.length >= MAX_PROFILES) throw new AppError("VALIDATION_FAILED", `أقصى عدد ${MAX_PROFILES} ملفات`)
  const isDefault = data.isDefault ?? existing.length === 0
  if (isDefault) await prisma.businessProfile.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } })
  return prisma.businessProfile.create({ data: { ...data, userId, isDefault } })
}

export async function updateProfile(userId: string, id: string, input: unknown) {
  await getOwnedProfile(userId, id)
  const data = clean(businessProfileSchema.parse(input))
  if (data.isDefault) await prisma.businessProfile.updateMany({ where: { userId, isDefault: true, id: { not: id } }, data: { isDefault: false } })
  return prisma.businessProfile.update({ where: { id }, data: { ...data, isDefault: data.isDefault ?? undefined } })
}

/** Archive (campaigns keep referencing it for their insights). */
export async function archiveProfile(userId: string, id: string) {
  await getOwnedProfile(userId, id)
  return prisma.businessProfile.update({ where: { id }, data: { archivedAt: new Date(), isDefault: false } })
}
