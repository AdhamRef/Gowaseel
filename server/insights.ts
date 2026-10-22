import { prisma } from "./db"
import { demoCampaignsArePaid } from "./env"

/** Month keys "YYYY-MM" for the last `n` months, oldest first (UTC). */
export function lastMonths(n: number, now = new Date()): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`)
  }
  return out
}

export function monthStart(key: string) {
  const [y, m] = key.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, 1))
}

/** Change vs previous period, for trend chips. */
export function trend(current: number, previous: number): { value: number; direction: "up" | "down" | "flat" } {
  const diff = current - previous
  return { value: Math.abs(diff), direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat" }
}

type Bucket = { _id: string; n: number; sum?: number }

/** Per-month counts of results delivered to a user (MongoDB aggregation). */
export async function deliveredByMonth(userId: string, months: string[]) {
  const rows = (await prisma.searchResult.aggregateRaw({
    pipeline: [
      { $match: { userId: { $oid: userId }, ...(demoCampaignsArePaid() ? {} : { isDemo: false }), deliveredAt: { $gte: { $date: monthStart(months[0]).toISOString() } } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$deliveredAt" } }, n: { $sum: 1 } } },
    ],
  })) as unknown as Bucket[]
  const map = new Map(rows.map((r) => [r._id, r.n]))
  return months.map((m) => ({ month: m, value: map.get(m) ?? 0 }))
}

/** Per-month approved revenue (EGP minor units) and order counts. */
export async function revenueByMonth(months: string[]) {
  const rows = (await prisma.paymentOrder.aggregateRaw({
    pipeline: [
      { $match: { status: "APPROVED", approvedAt: { $gte: { $date: monthStart(months[0]).toISOString() } } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$approvedAt" } }, n: { $sum: 1 }, sum: { $sum: "$amountMinor" } } },
    ],
  })) as unknown as Bucket[]
  const map = new Map(rows.map((r) => [r._id, r]))
  return months.map((m) => ({ month: m, value: map.get(m)?.sum ?? 0, orders: map.get(m)?.n ?? 0 }))
}
