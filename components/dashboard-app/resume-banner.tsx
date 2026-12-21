"use client"

import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft, PartyPopper } from "lucide-react"
import { PAYMENT } from "@/content/copy"
import { fetcher } from "@/lib/client/api"
import { Button } from "@/components/ui/button"

export interface WalletNextSteps {
  openOrder: { id: string; reference: string; status: string } | null
  resume: { orderId: string; label: string; path: string; approvedAt: string } | null
}

/**
 * «باقتك اتفعلت — كمّل حملة …» after an approved order that was bought from a
 * campaign. Disappears once the customer starts a paid campaign (server rule).
 */
export function ResumeBanner() {
  const { data } = useSWR<WalletNextSteps>("/api/wallet", fetcher)
  const r = data?.resume
  if (!r) return null
  return (
    <section
      aria-label={PAYMENT.approvedBanner(r.label)}
      className="relative isolate flex flex-wrap items-center gap-4 overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-l from-card to-emerald-500/10 p-4 sm:p-5"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-[0_8px_20px_-10px_rgba(16,185,129,0.9)]">
        <PartyPopper className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-base font-bold text-foreground">{PAYMENT.approvedBanner(r.label)}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{PAYMENT.approvedBannerBody}</p>
      </div>
      <Button asChild size="lg">
        <Link href={r.path}>
          {PAYMENT.resumeCta} <ArrowLeft aria-hidden />
        </Link>
      </Button>
    </section>
  )
}
