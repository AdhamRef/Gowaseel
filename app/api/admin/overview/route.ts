import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { queueHealth } from "@/server/queue"
import { unitWhere } from "@/server/credits/wallet"
import { paymentQueueSummary } from "@/server/payments/alerts"

/** Month-to-date prospecting economics (credits, AI, cost per delivered lead). */
async function prospectingMonth() {
  const now = new Date()
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const [sold, consumed, aiSold, aiConsumed, delivered, insights, aiCost, providerCost, campaigns, aiCampaigns] = await Promise.all([
    prisma.creditTransaction.aggregate({ where: { createdAt: { gte: month }, type: "PURCHASE", ...unitWhere("LEAD") }, _sum: { amount: true } }),
    prisma.creditTransaction.aggregate({ where: { createdAt: { gte: month }, type: { in: ["CAPTURE", "UNLOCK"] }, ...unitWhere("LEAD") }, _sum: { amount: true, reservedDelta: true } }),
    prisma.creditTransaction.aggregate({ where: { createdAt: { gte: month }, type: "PURCHASE", unit: "AI_INSIGHT" }, _sum: { amount: true } }),
    prisma.creditTransaction.aggregate({ where: { createdAt: { gte: month }, type: "CAPTURE", unit: "AI_INSIGHT" }, _sum: { reservedDelta: true } }),
    prisma.searchResult.count({ where: { deliveredAt: { gte: month }, isDemo: false } }),
    prisma.opportunityInsight.count({ where: { generatedAt: { gte: month }, isMock: false } }),
    prisma.aiUsageEvent.aggregate({ where: { createdAt: { gte: month }, isMock: false }, _sum: { costEgp: true } }),
    prisma.providerCostEvent.aggregate({ where: { createdAt: { gte: month }, kind: "USAGE" }, _sum: { costEgp: true } }),
    prisma.searchJob.count({ where: { createdAt: { gte: month }, isDemo: false } }),
    prisma.searchJob.count({ where: { createdAt: { gte: month }, isDemo: false, productMode: "AI_PROSPECTING" } }),
  ])
  const ai = aiCost._sum.costEgp ?? 0
  const scraping = providerCost._sum.costEgp ?? 0
  return {
    creditsSold: sold._sum.amount ?? 0,
    // CAPTURE moves reserved → spent (negative reservedDelta); UNLOCK spends from available.
    creditsConsumed: -(consumed._sum.reservedDelta ?? 0) - Math.min(0, consumed._sum.amount ?? 0),
    aiInsightsSold: aiSold._sum.amount ?? 0,
    aiInsightsConsumed: -(aiConsumed._sum.reservedDelta ?? 0),
    delivered,
    insights,
    aiCostEgp: ai,
    scrapingCostEgp: scraping,
    costPerDeliveredLeadEgp: delivered ? (ai + scraping) / delivered : null,
    campaigns,
    aiCampaigns,
    avgCostPerCampaignEgp: campaigns ? (ai + scraping) / campaigns : null,
  }
}

export const GET = route(async () => {
  await requireAdminUser(["ADMIN", "OPERATOR"])
  const since = new Date(Date.now() - 7 * 86400_000)
  const [users, newUsers, jobsByStatus, pendingPayments, needsInfo, failedJobs, deliveredWeek, mergeCandidates, openContacts, queue] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.searchJob.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.paymentOrder.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.paymentOrder.count({ where: { status: "NEEDS_INFO" } }),
    prisma.searchJob.count({ where: { status: "FAILED", createdAt: { gte: since } } }),
    prisma.searchResult.count({ where: { deliveredAt: { gte: since }, isDemo: false } }),
    prisma.businessMergeCandidate.count({ where: { status: "PENDING" } }),
    prisma.contactMessage.count({ where: { status: "OPEN" } }),
    queueHealth(),
  ])
  const [prospecting, paymentQueue] = await Promise.all([prospectingMonth(), paymentQueueSummary()])
  return json({
    users, newUsers7d: newUsers, pendingPayments, needsInfoPayments: needsInfo, failedJobs7d: failedJobs, deliveredRecords7d: deliveredWeek,
    mergeCandidates, openContacts, queue, prospecting, paymentQueue, jobsByStatus: Object.fromEntries(jobsByStatus.map((j) => [j.status, j._count._all])),
  })
})
