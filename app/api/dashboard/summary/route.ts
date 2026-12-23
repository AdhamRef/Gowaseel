import { json, requireUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { demoCampaignsArePaid } from "@/server/env"
import { getWalletSummary } from "@/server/credits/wallet"
import { getConfig } from "@/server/config/adminConfig"
import { deliveredByMonth, lastMonths, trend } from "@/server/insights"
import { getDashboardNextSteps } from "@/server/dashboard/summary"

/** Everything the home dashboard needs, in one round-trip. */
export const GET = route(async () => {
  const user = await requireUser()
  const months = lastMonths(6)
  const [wallet, cfg, series, jobs, lists, exportsCount, notifications, activeJobs, nextSteps] = await Promise.all([
    getWalletSummary(user.id),
    getConfig("search"),
    deliveredByMonth(user.id, months),
    prisma.searchJob.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, intent: true, mode: true, filters: true, status: true, requestedCount: true, fulfilledCount: true, actualCharged: true, isDemo: true, createdAt: true, productMode: true, campaignName: true, aiStatus: true, aiDelivered: true },
    }),
    prisma.savedList.count({ where: { userId: user.id } }),
    prisma.exportJob.count({ where: { userId: user.id } }),
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, type: true, title: true, body: true, link: true, createdAt: true } }),
    prisma.searchJob.count({ where: { userId: user.id, status: { in: ["QUEUED", "RUNNING"] } } }),
    getDashboardNextSteps(user.id),
  ])
  const thisMonth = series[series.length - 1]?.value ?? 0
  const lastMonth = series[series.length - 2]?.value ?? 0
  const totalDelivered = await prisma.searchResult.count({ where: { userId: user.id, ...(demoCampaignsArePaid() ? {} : { isDemo: false }) } })
  const [savedLeads, interested, contacted, notInterested, profiles, insights] = await Promise.all([
    prisma.searchResult.count({ where: { userId: user.id, prospectStatus: { in: ["SAVED", "CONTACTED", "INTERESTED", "NOT_INTERESTED"] } } }),
    prisma.searchResult.count({ where: { userId: user.id, prospectStatus: "INTERESTED" } }),
    prisma.searchResult.count({ where: { userId: user.id, prospectStatus: "CONTACTED" } }),
    prisma.searchResult.count({ where: { userId: user.id, prospectStatus: "NOT_INTERESTED" } }),
    prisma.businessProfile.count({ where: { userId: user.id, OR: [{ archivedAt: { isSet: false } }, { archivedAt: null }] } }),
    prisma.opportunityInsight.count({ where: { userId: user.id } }),
  ])

  return json({
    wallet: { ...wallet, trialRemaining: Math.max(0, cfg.trialPreviewLimit - wallet.trialPreviewsUsed) },
    kpis: {
      delivered: { total: totalDelivered, thisMonth, trend: trend(thisMonth, lastMonth) },
      lists,
      exports: exportsCount,
      activeJobs,
      savedLeads,
      interested,
      contacted,
      notInterested,
      profiles,
      insights,
    },
    series,
    recentJobs: jobs,
    activity: notifications,
    // Phase 5: the single next step to show, and repeat ideas from real campaigns.
    state: nextSteps.state,
    repeat: nextSteps.repeat,
    creditsPerRecord: cfg.creditsPerRecord,
  })
})
