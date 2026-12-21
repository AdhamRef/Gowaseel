"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, Loader2, Target, Wallet } from "lucide-react"
import { ERRORS, PAYMENT, PRICING } from "@/content/copy"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { recommendPackage } from "@/server/campaigns/recommend"
import type { ReturnTo } from "@/server/campaigns/resume"
import { Button } from "@/components/ui/button"
import { errorMessage } from "./shared"
import { pixel, track } from "@/lib/client/track"
import { checkoutEventId } from "@/server/analytics/events"

interface PackagesResponse {
  checkoutEnabled: boolean
  packages: { key: string; name: string; priceMinor: number; credits: number; aiInsights: number; deepResearch: number }[]
}

export interface Shortfall {
  leads: number
  ai: number
  research: number
}

/**
 * In-context "insufficient balance" (spec §12/§13): the exact shortfall, the
 * cheapest package that covers it, and a checkout that remembers the campaign
 * so approval brings the customer straight back with everything filled.
 */
export function ShortfallPanel({ gap, returnTo, onReduce }: { gap: Shortfall; returnTo: ReturnTo; onReduce: () => void }) {
  const router = useRouter()
  const pkgs = useSWR<PackagesResponse>("/api/packages", fetcher)
  const [busy, setBusy] = useState(false)
  const idem = useRef<string | null>(null)
  const fit = pkgs.data ? recommendPackage(pkgs.data.packages, gap) : null

  const parts = [
    gap.leads ? `${formatNumber(gap.leads)} كريدت` : null,
    gap.ai ? `${formatNumber(gap.ai)} تحليل` : null,
    gap.research ? `${formatNumber(gap.research)} بحث متعمق` : null,
  ].filter(Boolean)
  const allPackagesHref = `/dashboard/credits?${new URLSearchParams({
    leads: String(gap.leads),
    ai: String(gap.ai),
    research: String(gap.research),
    returnTo: returnTo.path,
    campaign: returnTo.label,
  })}#buy`

  async function buy(packageKey: string) {
    idem.current ??= newIdempotencyKey()
    setBusy(true)
    track("package_selected", { packageKey, placement: "builder-shortfall" })
    try {
      const res = await api<{ order: { id: string; amountMinor: number; currency: string } }>("/api/checkout", { body: { kind: "CREDITS", packageKey, returnTo }, idempotencyKey: idem.current })
      pixel("InitiateCheckout", { value: res.order.amountMinor / 100, currency: res.order.currency }, checkoutEventId(res.order.id))
      router.push(`/dashboard/billing/${res.order.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="shortfall-title" className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-4 sm:p-5">
      <h3 id="shortfall-title" className="flex items-center gap-2 text-[0.9375rem] font-bold text-amber-100">
        <Wallet className="h-4 w-4" aria-hidden /> {ERRORS.INSUFFICIENT_CREDITS}
      </h3>
      <p className="mt-1.5 text-[0.8125rem] leading-6 text-amber-200/90">ناقصك للحملة دي: {parts.join(" · ")}.</p>

      {!pkgs.data ? (
        <p className="mt-3 flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> بنجيب الباقات…
        </p>
      ) : !pkgs.data.checkoutEnabled ? (
        <p className="mt-3 text-[0.8125rem] text-amber-200/90">{ERRORS.CHECKOUT_DISABLED}</p>
      ) : fit ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3.5">
          <Target className="h-5 w-5 shrink-0 text-mint-ink" aria-hidden />
          {/* min basis: on narrow screens the button wraps under the text instead of squeezing it */}
          <div className="min-w-[12rem] flex-1">
            <p className="text-sm font-bold text-foreground">
              {fit.name} · <span className="tabular-nums">{formatEgp(fit.priceMinor)}</span>
            </p>
            <p className="text-xs leading-5 text-muted-foreground">
              {PRICING.recommended.shortfallReason} {formatNumber(fit.credits)} كريدت
              {fit.aiInsights ? ` · ${formatNumber(fit.aiInsights)} تحليل` : ""}
              {fit.deepResearch ? ` · ${formatNumber(fit.deepResearch)} بحث متعمق` : ""} · دفعة واحدة
            </p>
          </div>
          <Button type="button" onClick={() => void buy(fit.key)} disabled={busy} className="w-full sm:w-auto">
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} اشتري الباقة وكمّل <ArrowLeft aria-hidden />
          </Button>
        </div>
      ) : (
        <p className="mt-3 text-[0.8125rem] text-amber-200/90">{PRICING.recommended.none}</p>
      )}

      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem]">
        <Link href={allPackagesHref} className="font-semibold text-foreground underline-offset-2 hover:underline">
          شوف كل الباقات
        </Link>
        <button type="button" onClick={onReduce} className="font-semibold text-foreground underline-offset-2 hover:underline">
          أو قلّل عدد الشركات
        </button>
      </p>
      <p className="mt-2 text-xs leading-5 text-amber-200/90">{PAYMENT.afterApproval}</p>
    </section>
  )
}
