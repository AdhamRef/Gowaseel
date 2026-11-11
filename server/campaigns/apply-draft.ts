import { createHash } from "crypto"
import { z } from "zod"
import { prisma } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"
import { getConfig } from "../config/adminConfig"
import { ensureWallet } from "../credits/wallet"
import { createProfile, listProfiles } from "../profiles/service"
import { MAX_TYPES, getCategory } from "../taxonomy/categories"
import { getCity, getGovernorate } from "../taxonomy/geo"
import { createSearchJob } from "../search/service"
import { MAX_SEARCH_TERMS, canonicalTerms } from "../search/query"
import { logger } from "../logger"
import { getPublicCapabilities } from "../public/capabilities"

/**
 * Apply a public-funnel campaign draft to a signed-in account: completes
 * onboarding (business journey), creates or reuses the business profile and —
 * for a new customer — starts the FREE preview right away (real results,
 * masked contacts), so signup leads straight to evidence instead of more forms.
 * The visitor's chosen campaign size is kept as the upgrade target.
 * Idempotent: re-applying the same draft reuses the profile and the preview.
 */
export const applyDraftSchema = z.object({
  offer: z.string().trim().min(3).max(300),
  businessName: z.string().trim().max(120).optional().nullable(),
  seller: z.string().trim().max(80).optional().nullable(),
  categoryKey: z.string().max(64).optional().nullable(),
  categoryKeys: z.array(z.string().max(64)).max(MAX_TYPES).optional().nullable(),
  keywords: z.string().trim().max(120).optional().nullable(),
  terms: z.array(z.string().trim().min(2).max(60)).max(MAX_SEARCH_TERMS).optional().nullable(),
  governorateKey: z.string().max(64),
  cityKey: z.string().max(64).optional().nullable(),
  count: z.coerce.number().int().min(1).max(1000).optional().nullable(),
  /** Required only for accounts that never accepted the terms (Google sign-up). */
  acceptTerms: z.boolean().optional(),
  /** false = don't start the free preview (e.g. the visitor came from a plan to buy a package). */
  preview: z.boolean().optional(),
  /** The audience plan this draft came from: its saved business profile is linked to the plan. */
  planId: z.string().regex(/^[a-f0-9]{24}$/).optional().nullable(),
})
export type ApplyDraftInput = z.infer<typeof applyDraftSchema>

export interface ApplyDraftResult {
  profileId: string
  profileReused: boolean
  onboardingCompleted: boolean
  mode: "AI_PROSPECTING" | "PREVIEW"
  builderUrl: string
  /** The started free preview (null when none could start). */
  resultsUrl: string | null
  trialJobId: string | null
  /** Why the free preview couldn't start (shown before the builder). */
  trialNotice: string | null
}

/** Free-preview refusals the customer should read (anything else is a real error). */
const TRIAL_NOTICES = new Set(["TRIAL_EXHAUSTED", "TRIAL_USED", "TRIAL_BUSY", "TRIAL_UNAVAILABLE", "PROVIDER_UNAVAILABLE", "KILL_SWITCH", "RATE_LIMITED"])

const norm = (s: string) => s.trim().replace(/\s+/g, " ")

export async function applyCampaignDraft(userId: string, input: unknown, ctx: { ip?: string | null } = {}): Promise<ApplyDraftResult> {
  const d = applyDraftSchema.parse(input)
  const types = [...new Set([d.categoryKey, ...(d.categoryKeys ?? [])].filter((k): k is string => !!k && !!getCategory(k)))].slice(0, MAX_TYPES)
  const categoryKey = types[0] ?? null
  const categoryKeys = types.length > 1 ? types : null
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
    const missing = types.filter((k) => !profile!.targetCategories.includes(k))
    const targetCategories = missing.length ? [...profile.targetCategories, ...missing].slice(0, 10) : profile.targetCategories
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
      targetCategories: types,
      targetGovernorates: [d.governorateKey],
      targetCities: cityKey ? [cityKey] : [],
    })
  }
  // The plan's paid campaign will run under this profile (owned plans only; never changes a purchased one).
  if (d.planId) {
    await prisma.audiencePlan.updateMany({ where: { id: d.planId, userId, OR: [{ businessProfileId: null }, { businessProfileId: { isSet: false } }] }, data: { businessProfileId: profile.id } })
  }

  // First run: no credits yet but free previews left → start the real (masked) preview now.
  const [wallet, cfg] = await Promise.all([ensureWallet(userId), getConfig("search")])
  const trialRemaining = Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed)
  // Same draft → same preview (refresh, second tab): the key is the profile + targeting.
  const terms = canonicalTerms(d.terms)
  // Keywords only join the key when given, so drafts saved before keywords keep their preview.
  const target = createHash("sha256").update([categoryKey, keywords, d.governorateKey, cityKey, ...(terms ? [terms.join(",")] : []), ...(categoryKeys ? [categoryKeys.join(",")] : [])].join("|")).digest("hex").slice(0, 12)
  const trialKey = `trial_${profile.id}_${target}`
  const earlier = await prisma.searchJob.findUnique({ where: { idempotencyKey: `${userId}:${trialKey}` }, select: { id: true } })
  let mode: ApplyDraftResult["mode"] = earlier || (wallet.availableCredits < 1 && trialRemaining > 0) ? "PREVIEW" : "AI_PROSPECTING"

  let trialJobId: string | null = earlier?.id ?? null
  let trialNotice: string | null = null
  // Only a REAL-data preview starts by itself (that's what the funnel promises); demo sources keep the builder path.
  if (mode === "PREVIEW" && !trialJobId && d.preview !== false && (await getPublicCapabilities({ fresh: true })).trial) {
    try {
      const job = await createSearchJob(
        userId,
        { intent: "BUSINESS", mode: "PREVIEW", categoryKey, categoryKeys, keywords, searchTerms: terms, governorateKey: d.governorateKey, cityKey, requestedCount: trialRemaining, requirePhone: true },
        trialKey,
        { productMode: "BASIC", businessProfileId: profile.id, offerOverride: offer, targetCount: d.count ?? null },
        ctx,
      )
      trialJobId = job.id
    } catch (e) {
      if (!(e instanceof AppError) || !TRIAL_NOTICES.has(e.code)) throw e
      logger.info({ userId, code: e.code }, "free preview not started from the funnel")
      trialNotice = e.message
      mode = "AI_PROSPECTING"
    }
  }

  // The builder is the fallback (and "edit") path — it keeps the visitor's own campaign size.
  const qs = new URLSearchParams({ intent: "BUSINESS", mode, phone: "1", step: "how", from: "start", profile: profile.id, offer, gov: d.governorateKey })
  if (categoryKey) qs.set("category", categoryKey)
  if (categoryKeys) qs.set("types", categoryKeys.join("|"))
  if (keywords) qs.set("keywords", keywords)
  if (terms) qs.set("terms", terms.join("|"))
  if (cityKey) qs.set("city", cityKey)
  if (d.count) qs.set("count", String(d.count))
  else if (mode === "PREVIEW") qs.set("count", String(trialRemaining))

  return {
    profileId: profile.id, profileReused, onboardingCompleted, mode, builderUrl: `/dashboard/campaigns/new?${qs}`,
    resultsUrl: trialJobId ? `/dashboard/results/${trialJobId}` : null, trialJobId, trialNotice,
  }
}
