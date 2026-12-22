import { prisma } from "../db"
import { demoCampaignsArePaid } from "../env"
import { getConfig } from "../config/adminConfig"
import { getWalletSummary } from "../credits/wallet"
import { getPaymentNextSteps } from "../payments/next-step"
import { listEnabledPackages } from "../payments/orders"
import { getCategory } from "../taxonomy/categories"
import { getCity, getGovernorate } from "../taxonomy/geo"
import { builderLink } from "../campaigns/resume"
import { planSummary } from "../plans/summary"
import { deriveDashboardState, type DashboardState, type StateCampaign } from "./state"
import { repeatSuggestions, type PastCampaign, type RepeatSuggestion } from "./repeat"

interface Filters {
  categoryKey?: string | null
  keywords?: string | null
  governorateKey?: string | null
  cityKey?: string | null
  districtKey?: string | null
  requirePhone?: boolean
  requireWebsite?: boolean
}

/** «مطاعم في الجيزة» from stored campaign filters. */
export function campaignLabel(f: Filters, name?: string | null) {
  if (name?.trim()) return name.trim()
  const target = getCategory(f.categoryKey)?.ar ?? (f.keywords?.trim() || "شركات")
  const gov = getGovernorate(f.governorateKey)
  const city = getCity(f.governorateKey, f.cityKey)
  const area = [city && city.ar !== gov?.ar ? city.ar : null, gov?.ar].filter(Boolean).join("، ")
  return area ? `${target} في ${area}` : target
}

const NEW_CAMPAIGN = "/dashboard/campaigns/new"
const OPEN_ORDER = ["AWAITING_TRANSFER", "PENDING_REVIEW", "NEEDS_INFO"]

/**
 * Phase 1: a customer who saved a plan but never had a payment approved sees
 * "your plan is ready, finish payment" (with its open order, if any) instead
 * of a generic "start a campaign".
 */
export async function unpaidSavedPlan(userId: string, now = new Date()) {
  const paid = await prisma.paymentOrder.findFirst({ where: { userId, kind: "CREDITS", status: "APPROVED" }, select: { id: true } })
  if (paid) return null
  const plan = await prisma.audiencePlan.findFirst({
    where: { userId, status: { in: ["READY", "PAYMENT_PENDING"] } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, status: true, inputs: true, presentation: true, packageKey: true, orderId: true },
  })
  if (!plan) return null
  const order = plan.orderId
    ? await prisma.paymentOrder.findFirst({ where: { id: plan.orderId, userId }, select: { id: true, reference: true, status: true, amountMinor: true, expiresAt: true, itemSnapshot: true } })
    : null
  const open = order && OPEN_ORDER.includes(order.status) && (order.status !== "AWAITING_TRANSFER" || order.expiresAt > now) ? order : null
  const orderPkg = (order?.itemSnapshot as { packageKey?: unknown } | null)?.packageKey
  return {
    plan: planSummary({ ...plan, packageKey: plan.packageKey ?? (typeof orderPkg === "string" ? orderPkg : null) }),
    order: open ? { id: open.id, reference: open.reference, status: open.status, amountMinor: open.amountMinor } : null,
  }
}

/**
 * Next-step data for the home dashboard: the single state to show and repeat
 * suggestions from the customer's real campaigns. Read-only.
 */
export async function getDashboardNextSteps(userId: string, now = new Date()): Promise<{ state: DashboardState; repeat: RepeatSuggestion[] }> {
  const [wallet, cfg, next, jobs, profiles, packages] = await Promise.all([
    getWalletSummary(userId),
    getConfig("search"),
    getPaymentNextSteps(userId, now),
    prisma.searchJob.findMany({
      where: { userId, ...(demoCampaignsArePaid() ? {} : { isDemo: false }) },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true, intent: true, mode: true, filters: true, status: true, requestedCount: true, fulfilledCount: true, duplicateCount: true,
        productMode: true, campaignName: true, aiStatus: true, aiDelivered: true, businessProfileId: true, offerOverride: true, createdAt: true, finishedAt: true,
      },
    }),
    prisma.businessProfile.findMany({ where: { userId, OR: [{ archivedAt: { isSet: false } }, { archivedAt: null }] }, select: { id: true, mainOffer: true, targetCategories: true } }),
    listEnabledPackages().catch(() => []),
  ])

  const offerOf = (j: (typeof jobs)[number]) => j.offerOverride ?? profiles.find((p) => p.id === j.businessProfileId)?.mainOffer ?? null
  const campaigns: StateCampaign[] = jobs.map((j) => {
    const f = (j.filters ?? {}) as Filters
    const ai = j.productMode === "AI_PROSPECTING"
    return {
      id: j.id,
      label: campaignLabel(f, j.campaignName),
      status: j.status,
      mode: j.mode,
      ai,
      requestedCount: j.requestedCount,
      fulfilledCount: j.fulfilledCount,
      duplicateCount: j.duplicateCount,
      aiStatus: j.aiStatus ?? null,
      createdAt: j.createdAt,
      finishedAt: j.finishedAt,
      repeatHref: builderLink(
        {
          intent: j.intent, mode: ai ? "AI_PROSPECTING" : "BASIC", profileId: j.businessProfileId, offer: offerOf(j), categoryKey: f.categoryKey ?? null,
          keywords: f.keywords ?? null, governorateKey: f.governorateKey ?? null, cityKey: f.cityKey ?? null, districtKey: f.districtKey ?? null,
          count: j.requestedCount, requirePhone: !!f.requirePhone, requireWebsite: !!f.requireWebsite, research: 0, campaignName: null,
        },
        { step: "review", from: "repeat" },
      ),
    }
  })

  const latest = jobs[0]
  const latestStats =
    latest && (latest.status === "COMPLETED" || latest.status === "PARTIAL")
      ? await Promise.all([
          prisma.searchResult.count({ where: { searchJobId: latest.id, userId, business: { is: { phones: { isEmpty: false } } } } }),
          prisma.searchResult.count({ where: { searchJobId: latest.id, userId, prospectStatus: { in: ["SAVED", "CONTACTED", "INTERESTED", "NOT_INTERESTED"] } } }),
        ]).then(([withPhone, saved]) => ({ withPhone, saved, aiReady: latest.aiDelivered ?? 0 }))
      : null

  const savedPlan = await unpaidSavedPlan(userId, now)
  const state = deriveDashboardState({
    savedPlan,
    now,
    wallet: { available: wallet.availableCredits, ai: wallet.aiAvailable ?? 0, research: wallet.researchAvailable ?? 0, trialRemaining: Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed) },
    creditsPerRecord: cfg.creditsPerRecord,
    openOrder: next.openOrder,
    resume: next.resume ? { label: next.resume.label, path: next.resume.path } : null,
    campaigns,
    latestStats,
    packages: packages.map((p) => ({ key: p.key, name: p.name, priceMinor: p.priceMinor, credits: p.credits, aiInsights: p.aiInsights ?? 0, deepResearch: p.deepResearch ?? 0, enabled: p.enabled })),
    newCampaignHref: NEW_CAMPAIGN,
  })

  const past: PastCampaign[] = jobs.map((j) => {
    const f = (j.filters ?? {}) as Filters
    return {
      intent: j.intent, productMode: j.productMode === "AI_PROSPECTING" ? "AI_PROSPECTING" : "BASIC", categoryKey: f.categoryKey ?? null, keywords: f.keywords ?? null,
      governorateKey: f.governorateKey ?? null, requestedCount: j.requestedCount, fulfilledCount: j.fulfilledCount, requirePhone: !!f.requirePhone,
      profileId: j.businessProfileId, offer: offerOf(j),
    }
  })
  return { state, repeat: repeatSuggestions(past, profiles) }
}
