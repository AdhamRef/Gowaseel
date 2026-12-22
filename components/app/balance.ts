"use client"

import useSWR from "swr"
import { fetcher } from "@/lib/client/api"

/**
 * Low balance = 80% or more of the last package's balance used (FUNNEL Phase 4,
 * app-ux D4). Pure; works in credit units (divide by creditsPerRecord for «عميل»).
 */
export function isLowBalance(available: number, lastPurchase: number | null | undefined): boolean {
  if (!lastPurchase || lastPurchase <= 0) return false
  return available < lastPurchase && available <= lastPurchase * 0.2
}

/** Clients the balance covers («رصيد عملاء»). */
export function clientsFromCredits(credits: number, creditsPerRecord: number | null | undefined): number {
  return Math.floor(Math.max(0, credits) / Math.max(1, creditsPerRecord ?? 1))
}

interface TxPage {
  items: { type: string; amount: number }[]
}

/**
 * Credits granted by the customer's latest package purchase (null = never bought).
 * Client-side until the backend exposes `lowBalance` in /api/dashboard/summary.
 */
export function useLastPurchase(enabled = true): number | null {
  const { data } = useSWR<TxPage>(enabled ? "/api/wallet/transactions?pageSize=50" : null, fetcher, { revalidateOnFocus: false, refreshInterval: 300_000 })
  const tx = data?.items.find((t) => t.type === "PURCHASE" && t.amount > 0)
  return tx ? tx.amount : null
}
