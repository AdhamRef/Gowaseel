import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { getConfig } from "@/server/config/adminConfig"
import { aiKeyConfigured } from "@/server/ai/client"

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/** AI engine status + usage. Reports whether a key is set — never the key. */
export const GET = route(async () => {
  await requireAdminUser()
  const now = new Date()
  const day = startOfUtcDay(now)
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const sum = (since: Date) =>
    prisma.aiUsageEvent.aggregate({
      where: { createdAt: { gte: since }, isMock: false },
      _sum: { costEgp: true, costUsd: true, inputTokens: true, outputTokens: true },
      _count: true,
    })
  const [cfg, today, thisMonth, failuresMonth, insightsMonth, insightsTotal, recentErrors, campaigns] = await Promise.all([
    getConfig("ai"),
    sum(day),
    sum(month),
    prisma.aiUsageEvent.count({ where: { createdAt: { gte: month }, success: false, isMock: false } }),
    prisma.opportunityInsight.count({ where: { generatedAt: { gte: month }, isMock: false } }),
    prisma.opportunityInsight.count({ where: { isMock: false } }),
    prisma.aiUsageEvent.findMany({
      where: { success: false },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, searchJobId: true, model: true, errorCode: true, batchSize: true, createdAt: true },
    }),
    prisma.searchJob.groupBy({ by: ["aiStatus"], where: { productMode: "AI_PROSPECTING", createdAt: { gte: month } }, _count: true }),
  ])
  const view = (a: Awaited<ReturnType<typeof sum>>) => ({
    calls: a._count,
    costEgp: a._sum.costEgp ?? 0,
    costUsd: a._sum.costUsd ?? 0,
    inputTokens: a._sum.inputTokens ?? 0,
    outputTokens: a._sum.outputTokens ?? 0,
  })
  const monthView = view(thisMonth)
  return json({
    keyConfigured: aiKeyConfigured(),
    keyEnvVar: "OPENAI_API_KEY",
    enabled: cfg.enabled,
    model: cfg.model,
    today: view(today),
    month: monthView,
    failuresMonth,
    insightsMonth,
    insightsTotal,
    costPerInsightEgp: insightsMonth ? monthView.costEgp / insightsMonth : null,
    budgets: { daily: cfg.dailyBudgetEgp, monthly: cfg.monthlyBudgetEgp, perCampaign: cfg.maxCostPerCampaignEgp },
    campaignsByAiStatus: campaigns.map((c) => ({ status: c.aiStatus ?? "NONE", count: c._count })),
    recentErrors,
  })
})
