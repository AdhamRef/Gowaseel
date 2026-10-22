import { prisma } from "../db"
import type { ProviderRuntimeConfig } from "./types"

function startOfUtcDay(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}
function startOfUtcMonth(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
}

async function spendSince(providerKey: string | null, since: Date) {
  const agg = await prisma.providerCostEvent.aggregate({
    where: { ...(providerKey ? { providerKey } : {}), kind: { in: ["USAGE", "BENCHMARK"] }, createdAt: { gte: since } },
    _sum: { costEgp: true },
  })
  return agg._sum.costEgp ?? 0
}

export interface BudgetCheck {
  allowed: boolean
  reason: string | null
  spentToday: number
  spentMonth: number
}

/**
 * Hard spending ceilings, checked BEFORE every paid provider call using the
 * projected cost of that call. Zero-cost calls (cache/demo) always pass.
 */
export async function checkBudget(args: {
  config: ProviderRuntimeConfig
  projectedCostEgp: number
  jobSpentEgp: number
  globalDailyCapEgp: number
}): Promise<BudgetCheck> {
  const { config, projectedCostEgp, jobSpentEgp } = args
  if (projectedCostEgp <= 0) return { allowed: true, reason: null, spentToday: 0, spentMonth: 0 }
  const [spentToday, spentMonth, globalToday] = await Promise.all([
    spendSince(config.key, startOfUtcDay()),
    spendSince(config.key, startOfUtcMonth()),
    args.globalDailyCapEgp > 0 ? spendSince(null, startOfUtcDay()) : Promise.resolve(0),
  ])
  const fail = (reason: string) => ({ allowed: false, reason, spentToday, spentMonth })
  if (config.maxSpendPerJobEgp <= 0 || config.dailySpendCapEgp <= 0 || config.monthlySpendCapEgp <= 0) return fail("CAPS_NOT_SET")
  if (jobSpentEgp + projectedCostEgp > config.maxSpendPerJobEgp) return fail("JOB_CAP")
  if (spentToday + projectedCostEgp > config.dailySpendCapEgp) return fail("DAILY_CAP")
  if (spentMonth + projectedCostEgp > config.monthlySpendCapEgp) return fail("MONTHLY_CAP")
  if (args.globalDailyCapEgp > 0 && globalToday + projectedCostEgp > args.globalDailyCapEgp) return fail("GLOBAL_DAILY_CAP")
  return { allowed: true, reason: null, spentToday, spentMonth }
}

export async function providerSpendSummary(providerKey: string) {
  const [today, month] = await Promise.all([spendSince(providerKey, startOfUtcDay()), spendSince(providerKey, startOfUtcMonth())])
  return { today, month }
}
