"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, Loader2, Target, Wallet } from "lucide-react"
import { ERRORS, PAYMENT, PRICING } from "@/content/copy"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { clientsOf, egp } from "@/components/billing/logic"
import { recommendPackage } from "@/server/campaigns/recommend"
import type { ReturnTo } from "@/server/campaigns/resume"
import { Button } from "@/components/ui/button"
import { errorMessage } from "./shared"
import { pixel, track } from "@/lib/client/track"
import { checkoutEventId } from "@/server/analytics/events"

interface PackagesResponse {
  checkoutEnabled: boolean
  creditsPerRecord?: number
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

  const perRecord = Math.max(1, pkgs.data?.creditsPerRecord ?? 1)
  const parts = [
    gap.leads ? `${formatNumber(Math.ceil(gap.leads / perRecord))} عميل` : null,
    gap.ai ? `${formatNumber(gap.ai)} رسالة أولى` : null,
    gap.research ? `${formatNumber(gap.research)} قراية موقع` : null,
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
    <section aria-labelledby="shortfall-title" className="rounded-2xl border border-warning/30 bg-warning-soft p-4 sm:p-5">
      <h3 id="shortfall-title" className="flex items-center gap-2 font-semibold text-warning-ink">
        <Wallet className="size-5 shrink-0" aria-hidden /> {ERRORS.INSUFFICIENT_CREDITS}
      </h3>
      <p className="mt-1.5 text-sm text-foreground">{PAYMENT.checkout.shortfall(parts.join(" · "))}</p>

      {!pkgs.data ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> بنجيب الباقات…
        </p>
      ) : !pkgs.data.checkoutEnabled ? (
        <p className="mt-3 text-sm text-foreground">{ERRORS.CHECKOUT_DISABLED}</p>
      ) : fit ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4">
          <Target className="size-5 shrink-0 text-primary" aria-hidden />
          {/* min basis: on narrow screens the button wraps under the text instead of squeezing it */}
          <div className="min-w-[12rem] flex-1">
            <p className="font-semibold text-foreground">
              {fit.name} · <span className="num">{egp(fit.priceMinor)}</span>
            </p>
            <p className="text-meta text-muted-foreground">
              {PRICING.recommended.shortfallReason} <span className="num">{formatNumber(clientsOf(fit, perRecord))}</span> عميل · دفعة واحدة
            </p>
          </div>
          <Button type="button" size="lg" onClick={() => void buy(fit.key)} loading={busy} disabled={busy} className="w-full sm:w-auto">
            {busy ? PAYMENT.checkout.busy : PAYMENT.checkout.cta(egp(fit.priceMinor))} {busy ? null : <ArrowLeft aria-hidden />}
          </Button>
        </div>
      ) : (
        <p className="mt-3 text-sm text-foreground">{PRICING.recommended.none}</p>
      )}

      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href={allPackagesHref} className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
          شوف كل الباقات
        </Link>
        <button type="button" onClick={onReduce} className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
          أو قلّل عدد العملاء
        </button>
      </p>
      <p className="text-meta text-muted-foreground">{PAYMENT.afterApproval}</p>
    </section>
  )
}
