import type { SearchJob } from "@prisma/client"
import { prisma, withTransaction } from "../db"
import { AppError } from "../errors"
import { getConfig } from "../config/adminConfig"
import { applyCreditChange, getWalletSummary } from "../credits/wallet"
import type { CanonicalQuery } from "./query"
import { createSearchJob, getOwnedJob, type JobSnapshot } from "./service"

/**
 * Turn a finished free preview into the full campaign the visitor asked for:
 * unlock every previewed company (one transaction) and start a paid run for
 * the rest of the intended size. The paid run never re-delivers businesses the
 * user already has, so the previewed companies are kept, not repeated.
 *
 * The balance is checked for BOTH parts before anything changes. Idempotent:
 * a retry finds nothing left to unlock and returns the same paid job.
 */
export interface UpgradePlan {
  previewCompanies: number
  targetCount: number
  remaining: number
  unlockCredits: number
  runCredits: number
  aiNeeded: number
  creditsNeeded: number
}

export async function planPreviewUpgrade(job: SearchJob, requested?: number | null): Promise<UpgradePlan> {
  const cfg = await getConfig("search")
  const preview = await prisma.searchResult.findMany({ where: { searchJobId: job.id, visibility: "PREVIEW" }, select: { isDemo: true } })
  const snap = job.providerSnapshot as unknown as JobSnapshot | null
  const delivered = job.fulfilledCount
  const wanted = requested ?? snap?.funnel?.targetCount ?? job.requestedCount
  const targetCount = Math.max(delivered, Math.min(wanted, cfg.maxRequestedPerJob))
  const remaining = Math.max(0, targetCount - delivered)
  // The paid run charges like any new campaign on this source (demo sources may be free).
  const runCharging = !job.isDemo || !!snap?.demoChargesCredits
  const unlockCredits = preview.filter((r) => !r.isDemo).length * cfg.unlockCostCredits
  const runCredits = runCharging ? remaining * cfg.creditsPerRecord : 0
  const aiNeeded = job.productMode === "AI_PROSPECTING" && runCharging ? remaining : 0
  return { previewCompanies: preview.length, targetCount, remaining, unlockCredits, runCredits, aiNeeded, creditsNeeded: unlockCredits + runCredits }
}

export async function upgradePreview(userId: string, jobId: string, requested: number | null | undefined, ctx: { ip?: string | null } = {}) {
  const job = await getOwnedJob(userId, jobId)
  if (job.mode !== "PREVIEW") throw new AppError("VALIDATION_FAILED", "دي مش معاينة مجانية")
  if (job.status !== "COMPLETED" && job.status !== "PARTIAL") throw new AppError("INVALID_TRANSITION", "المعاينة لسه شغالة أو مارجعتش شركات")

  const plan = await planPreviewUpgrade(job, requested)
  // A retry after a successful upgrade: the paid run already exists (and reserved its credits).
  const nextKey = `upgrade_${job.id}`
  const existing = await prisma.searchJob.findUnique({ where: { idempotencyKey: `${userId}:${nextKey}` }, select: { id: true } })
  const creditsNeeded = plan.unlockCredits + (existing ? 0 : plan.runCredits)
  const aiNeeded = existing ? 0 : plan.aiNeeded
  const wallet = await getWalletSummary(userId)
  if (wallet.availableCredits < creditsNeeded || wallet.aiAvailable < aiNeeded) {
    throw new AppError("INSUFFICIENT_CREDITS", "رصيدك مش مكفي الحملة دي. اختار باقة وهنكمّلها لك بعد الموافقة.", {
      creditsNeeded, creditsAvailable: wallet.availableCredits, aiNeeded, aiAvailable: wallet.aiAvailable,
    })
  }

  // 1) Unlock the previewed companies (real ones cost the unlock price; demo rows are free).
  const cfg = await getConfig("search")
  const unlocked = await withTransaction(async (tx) => {
    const now = new Date()
    const real = await tx.searchResult.updateMany({
      where: { searchJobId: job.id, userId, visibility: "PREVIEW", isDemo: false },
      data: { visibility: "UNLOCKED", unlockedAt: now, chargedCredits: cfg.unlockCostCredits },
    })
    const demo = await tx.searchResult.updateMany({
      where: { searchJobId: job.id, userId, visibility: "PREVIEW", isDemo: true },
      data: { visibility: "UNLOCKED", unlockedAt: now, chargedCredits: 0 },
    })
    const charge = real.count * cfg.unlockCostCredits
    if (charge > 0) {
      await applyCreditChange(
        { userId, type: "UNLOCK", availableDelta: -charge, idempotencyKey: `unlock-preview:${job.id}`, referenceType: "SearchJob", referenceId: job.id, reason: "فتح شركات المعاينة" },
        tx,
      )
    }
    return real.count + demo.count
  })

  // 2) The rest of the campaign as a normal paid run (same targeting, profile and offer).
  let next: SearchJob | null = null
  if (existing) return { unlocked, plan, previewJobId: job.id, nextJobId: existing.id }
  if (plan.remaining > 0) {
    const q = job.filters as unknown as CanonicalQuery
    next = await createSearchJob(
      userId,
      {
        intent: q.intent, mode: "PAID", categoryKey: q.categoryKey, categoryKeys: q.categoryKeys ?? null, keywords: q.keywords, searchTerms: q.searchTerms ?? null, governorateKey: q.governorateKey,
        cityKey: q.cityKey, districtKey: q.districtKey, requestedCount: plan.remaining, requirePhone: q.requirePhone, requireWebsite: q.requireWebsite,
        filters: q.filters ?? null,
      },
      nextKey,
      {
        productMode: job.productMode === "AI_PROSPECTING" ? "AI_PROSPECTING" : "BASIC",
        businessProfileId: job.businessProfileId, campaignName: job.campaignName, offerOverride: job.offerOverride,
      },
      ctx,
    )
  }
  return { unlocked, plan, previewJobId: job.id, nextJobId: next?.id ?? null }
}
