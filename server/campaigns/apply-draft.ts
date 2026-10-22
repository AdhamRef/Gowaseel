import { z } from "zod"
import { prisma } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"
import { getConfig } from "../config/adminConfig"
import { ensureWallet } from "../credits/wallet"
import { createProfile, listProfiles } from "../profiles/service"
import { getCategory } from "../taxonomy/categories"
import { getCity, getGovernorate } from "../taxonomy/geo"

/**
 * Apply a public-funnel campaign draft to a signed-in account (Phase 3):
 * completes onboarding (business journey), creates or reuses the business
 * profile, and returns the builder URL opened at the "how many / mode" step.
 * Idempotent: re-applying the same draft reuses the same profile.
 */
export const applyDraftSchema = z.object({
  offer: z.string().trim().min(3).max(300),
  businessName: z.string().trim().max(120).optional().nullable(),
  seller: z.string().trim().max(80).optional().nullable(),
  categoryKey: z.string().max(64).optional().nullable(),
  keywords: z.string().trim().max(120).optional().nullable(),
  governorateKey: z.string().max(64),
  cityKey: z.string().max(64).optional().nullable(),
  count: z.coerce.number().int().min(1).max(1000).optional().nullable(),
  /** Required only for accounts that never accepted the terms (Google sign-up). */
  acceptTerms: z.boolean().optional(),
})
export type ApplyDraftInput = z.infer<typeof applyDraftSchema>

export interface ApplyDraftResult {
  profileId: string
  profileReused: boolean
  onboardingCompleted: boolean
  mode: "AI_PROSPECTING" | "PREVIEW"
  builderUrl: string
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ")

export async function applyCampaignDraft(userId: string, input: unknown): Promise<ApplyDraftResult> {
  const d = applyDraftSchema.parse(input)
  const categoryKey = d.categoryKey && getCategory(d.categoryKey) ? d.categoryKey : null
  const keywords = d.keywords?.trim() || null
  if (!categoryKey && !(keywords && keywords.length >= 2)) throw new AppError("VALIDATION_FAILED", "اختار نوع الشركات اللي بتستهدفها")
  if (!getGovernorate(d.governorateKey)) throw new AppError("VALIDATION_FAILED", "المحافظة غير معروفة")
  const cityKey = d.cityKey && getCity(d.governorateKey, d.cityKey) ? d.cityKey : null
  const offer = norm(d.offer)

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, passwordHash: true, hasCompletedOnboarding: true } })
  if (!user) throw new AppError("UNAUTHENTICATED", "سجّل دخول الأول")

  // Onboarding: email sign-ups accepted the terms on the sign-up form; other
  // accounts (Google) must accept them here, once.
  let onboardingCompleted = false
  if (!user.hasCompletedOnboarding) {
    if (!user.passwordHash && d.acceptTerms !== true) {
      throw new AppError("VALIDATION_FAILED", "لازم توافق على الشروط وسياسة الخصوصية عشان نكمّل.", { needsConsent: true })
    }
    await prisma.user.update({ where: { id: userId }, data: { hasCompletedOnboarding: true, primaryIntent: "BUSINESS" } })
    await writeAudit({ actorId: userId, entity: "User", entityId: userId, action: "ONBOARDING_COMPLETED", meta: { intent: "BUSINESS", source: "funnel", termsAcceptedHere: !user.passwordHash } })
    onboardingCompleted = true
  }

  // Profile: reuse one selling the same thing (idempotent re-apply), else create.
  const profiles = await listProfiles(userId)
  let profile = profiles.find((p) => norm(p.mainOffer) === offer) ?? null
  const profileReused = !!profile
  if (profile) {
    const targetCategories = categoryKey && !profile.targetCategories.includes(categoryKey) ? [...profile.targetCategories, categoryKey].slice(0, 10) : profile.targetCategories
    const targetGovernorates = !profile.targetGovernorates.includes(d.governorateKey) ? [...profile.targetGovernorates, d.governorateKey].slice(0, 27) : profile.targetGovernorates
    if (targetCategories !== profile.targetCategories || targetGovernorates !== profile.targetGovernorates) {
      profile = await prisma.businessProfile.update({ where: { id: profile.id }, data: { targetCategories, targetGovernorates } })
    }
  } else {
    const businessName = d.businessName?.trim() || user.name?.trim() || "شركتي"
    profile = await createProfile(userId, {
      businessName: businessName.length >= 2 ? businessName : "شركتي",
      industry: d.seller?.trim() || null,
      mainOffer: offer,
      idealCustomers: keywords,
      services: [],
      targetCategories: categoryKey ? [categoryKey] : [],
      targetGovernorates: [d.governorateKey],
      targetCities: cityKey ? [cityKey] : [],
    })
  }

  // First run: no credits yet but free previews left → start with a real (masked) preview.
  const [wallet, cfg] = await Promise.all([ensureWallet(userId), getConfig("search")])
  const trialRemaining = Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed)
  const mode = wallet.availableCredits < 1 && trialRemaining > 0 ? "PREVIEW" : "AI_PROSPECTING"

  const qs = new URLSearchParams({ intent: "BUSINESS", mode, phone: "1", step: "how", from: "start", profile: profile.id, offer, gov: d.governorateKey })
  if (categoryKey) qs.set("category", categoryKey)
  if (keywords) qs.set("keywords", keywords)
  if (cityKey) qs.set("city", cityKey)
  if (d.count) qs.set("count", String(mode === "PREVIEW" ? Math.min(d.count, trialRemaining) : d.count))
  else if (mode === "PREVIEW") qs.set("count", String(trialRemaining))

  return { profileId: profile.id, profileReused, onboardingCompleted, mode, builderUrl: `/dashboard/campaigns/new?${qs}` }
}
