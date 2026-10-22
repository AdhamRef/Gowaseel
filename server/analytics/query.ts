import { z } from "zod"
import { EXPERIMENTS, type ExperimentKey } from "@/lib/experiments"
import type { FunnelQuery } from "./report"

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** Admin funnel filters from the query string; default = last 30 days (UTC days, inclusive). */
export function parseFunnelQuery(sp: URLSearchParams, now = new Date()): FunnelQuery {
  const to = day.safeParse(sp.get("to")).success ? new Date(`${sp.get("to")}T00:00:00Z`) : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const from = day.safeParse(sp.get("from")).success ? new Date(`${sp.get("from")}T00:00:00Z`) : new Date(to.getTime() - 29 * 86400_000)
  const end = new Date(to.getTime() + 86400_000) // inclusive end day
  const source = sp.get("source")?.trim().slice(0, 60) || null
  const [k, v] = (sp.get("exp") ?? "").split(":")
  const experiment = k in EXPERIMENTS && (EXPERIMENTS[k as ExperimentKey] as readonly string[]).includes(v) ? { key: k as ExperimentKey, variant: v } : null
  return { from: from <= end ? from : end, to: end, source, experiment }
}

export const adSpendSchema = z.object({
  day,
  source: z.string().trim().min(1).max(60).regex(/^[\w.\- ]+$/),
  amountMinor: z.number().int().min(1).max(100_000_000_00),
  note: z.string().trim().max(200).optional().nullable(),
})
