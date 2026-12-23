"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, CreditCard, ShieldCheck, Target } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { pixel, track } from "@/lib/client/track"
import { checkoutEventId } from "@/server/analytics/events"
import { recommendPackage } from "@/server/campaigns/recommend"
import { sanitizeReturnTo } from "@/server/campaigns/resume"
import { Callout, EmptyState, ErrorState, LoadingRows } from "@/components/kit"
import { ReceiptRow } from "@/components/kit/receipt"
import { ActionBar } from "@/components/kit/action-bar"
import { PayMarks } from "@/components/brand/pay-marks"
import { Guilloche } from "@/components/brand/guilloche"
import { Button } from "@/components/ui/button"
import { errorMessage } from "@/components/dashboard-app/shared"
import { PAYMENT, PRICING } from "@/content/copy"
import { CTA_NOTE, PLANS } from "@/content/plans"
import { FounderCard } from "./founder-card"
import { PackagePicker, type CheckoutPackage } from "./package-picker"
import { PaymentTracker } from "./waiting-tracker"
import { clientsOf, egp, pickPackages, planAlreadyPaid, planLine } from "./logic"

const C = PAYMENT.checkout

export interface PackagesResponse {
  checkoutEnabled: boolean
  cardEnabled?: boolean
  aiAvailable?: boolean
  creditsPerRecord: number
  trial?: { available: boolean; size: number }
  support?: {
    receiverName: string | null
    supportHours: string | null
    reviewWindowMinutes: number | null
    whatsappNumber: string | null
    whatsappLink: string | null
  }
  packages: (CheckoutPackage & {
    description: string | null
    currency: string
    exportAllowed: boolean
  })[]
}
interface PlanResponse {
  plan: {
    id: string
    status: string
    packageKey: string | null
    presentation: { categories?: { label: string }[]; area?: string } | null
  }
}
export interface OpenOrderLite {
  id: string
  status: string
  itemSnapshot: { audiencePlanId?: string } | null
}

/** Campaign context from the URL: shortfall (leads/ai/research), return target, package and saved plan. */
export function useBuyContext() {
  const params = useSearchParams()
  return useMemo(() => {
    const num = (k: string) => {
      const v = Number(params.get(k))
      return Number.isInteger(v) && v > 0 && v <= 100000 ? v : 0
    }
    const need = {
      leads: num("leads"),
      ai: num("ai"),
      research: num("research"),
    }
    const hasNeed = need.leads + need.ai + need.research > 0
    const returnTo = sanitizeReturnTo({
      path: params.get("returnTo"),
      label: params.get("campaign"),
    })
    const plan = params.get("plan")
    // A saved audience plan: the paid campaign runs that plan right after the payment is confirmed.
    const audiencePlanId = plan && /^[a-f0-9]{24}$/.test(plan) ? plan : null
    return {
      need: hasNeed ? need : null,
      returnTo,
      packageKey: params.get("package"),
      audiencePlanId,
    }
  }, [params])
}

/** The saved plan in the URL, or null once it was paid: then this purchase is a plain top-up. Shared by the page header and the checkout. */
export function usePlanContext() {
  const url = useBuyContext()
  const plan = useSWR<PlanResponse>(url.audiencePlanId ? `/api/plans/${url.audiencePlanId}` : null, fetcher)
  const planPaid = planAlreadyPaid(plan.data?.plan.status)
  return { plan, planPaid, ctx: planPaid ? { ...url, audiencePlanId: null } : url }
}

const HIGHLIGHTED = PLANS.find((p) => p.highlighted)?.key ?? null

/**
 * The confirm-and-pay screen (FUNNEL Phase 1 item 2, design-system-b §1.3/§7 WP4):
 * the saved plan on top, packages as receipts with the plan's package
 * pre-selected (never the top tier by default), the order summary with the
 * terms right above the button, the founder, and a mobile ActionBar.
 * The wallet number appears on the next screen, once the order exists.
 */
export function Checkout({
  openOrders = [],
  stickyCta = true,
}: {
  openOrders?: OpenOrderLite[]
  /** Mobile sticky pay bar. Off for returning users topping up, so the page does not push. */
  stickyCta?: boolean
}) {
  const router = useRouter()
  // An old link to a plan that was already paid: sell a normal top-up instead of an order the server refuses.
  const { plan, planPaid, ctx } = usePlanContext()
  const pkgs = useSWR<PackagesResponse>("/api/packages", fetcher)
  const [buying, setBuying] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const keys = useRef<Record<string, string>>({})

  const list = pkgs.data?.packages ?? []
  const fit = ctx.need && list.length ? recommendPackage(list, ctx.need) : null
  const { selectedKey, recommendedKey } = pickPackages(list, {
    requested: ctx.packageKey,
    planKey: plan.data?.plan.packageKey,
    fitKey: fit?.key,
    highlightedKey: HIGHLIGHTED,
  })
  const chosen = list.find((p) => p.key === picked) ?? list.find((p) => p.key === selectedKey) ?? null

  useEffect(() => {
    if (!list.length) return
    const rec = recommendedKey ?? "none"
    track(
      "package_viewed",
      {
        placement: "credits",
        packageKeys: list.map((p) => p.key),
        recommended: rec,
      },
      { once: `package_viewed:credits:${rec}` },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkgs.data, recommendedKey])

  async function buy(packageKey: string, gateway: "VODAFONE_CASH" | "PAYMOB" = "VODAFONE_CASH") {
    if (buying) return
    const k = `${packageKey}:${gateway}`
    keys.current[k] ??= newIdempotencyKey()
    setBuying(gateway)
    track("package_selected", {
      packageKey,
      placement: ctx.returnTo ? "credits-campaign" : "credits",
    })
    try {
      const res = await api<{
        order: { id: string; amountMinor: number; currency: string }
      }>("/api/checkout", {
        body: {
          kind: "CREDITS",
          packageKey,
          gateway,
          ...(ctx.returnTo ? { returnTo: ctx.returnTo } : {}),
          ...(ctx.audiencePlanId ? { audiencePlanId: ctx.audiencePlanId } : {}),
        },
        idempotencyKey: keys.current[k],
      })
      pixel(
        "InitiateCheckout",
        { value: res.order.amountMinor / 100, currency: res.order.currency },
        checkoutEventId(res.order.id),
      )
      if (gateway === "PAYMOB") {
        // Hosted checkout; the order becomes paid only from the gateway's verified callback.
        const s = await api<{ redirectUrl: string }>("/api/checkout/paymob", {
          body: { orderId: res.order.id },
        })
        window.location.assign(s.redirectUrl)
        return
      }
      router.push(`/dashboard/billing/${res.order.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setBuying(null)
    }
  }

  if (pkgs.error) return <ErrorState message={errorMessage(pkgs.error)} onRetry={() => pkgs.mutate()} />
  if (!pkgs.data) return <LoadingRows rows={4} />
  if (!pkgs.data.checkoutEnabled)
    return (
      <Callout tone="warning" title={C.disabledTitle}>
        {C.disabledBody}{" "}
        <Link href="/contact?topic=SUPPORT" className="inline-flex items-center font-semibold underline underline-offset-4 max-sm:min-h-11">
          {C.contact}
        </Link>
      </Callout>
    )
  if (!list.length || !chosen)
    return <EmptyState title={C.emptyTitle} description={C.emptyBody} icon={<CreditCard />} />

  const d = pkgs.data
  const support = d.support
  const label = (planPaid ? null : planLine(plan.data?.plan.presentation)) ?? ctx.returnTo?.label ?? null
  const isCampaign = !!(ctx.audiencePlanId || ctx.returnTo)
  const amount = egp(chosen.priceMinor)
  const cta = isCampaign ? C.cta(amount) : C.ctaTopUp(amount)
  const planOrder = ctx.audiencePlanId
    ? openOrders.find((o) => o.itemSnapshot?.audiencePlanId === ctx.audiencePlanId)
    : null
  // The money was already sent for this plan: never offer to pay again, only to follow that order.
  const sent = planOrder && planOrder.status !== "AWAITING_TRANSFER" ? planOrder : null
  const needParts = ctx.need
    ? [
        ctx.need.leads ? `${formatNumber(Math.ceil(ctx.need.leads / Math.max(1, d.creditsPerRecord)))} عميل` : null,
        d.aiAvailable && ctx.need.ai ? `${formatNumber(ctx.need.ai)} رسالة أولى` : null,
        d.aiAvailable && ctx.need.research ? `${formatNumber(ctx.need.research)} قراية موقع` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : ""

  const followButton = sent ? (
    <Button asChild size="xl" block>
      <Link href={`/dashboard/billing/${sent.id}`}>
        {C.openOrderFollow} <ArrowLeft aria-hidden />
      </Link>
    </Button>
  ) : null

  const payButtons = followButton ?? (
    <>
      <Button
        size="xl"
        block
        loading={buying === "VODAFONE_CASH"}
        disabled={!!buying}
        onClick={() => buy(chosen.key)}
        data-cta="checkout-pay"
      >
        {buying === "VODAFONE_CASH" ? C.busy : cta}
        {buying ? null : <ArrowLeft aria-hidden />}
      </Button>
      {d.cardEnabled ? (
        <Button
          size="lg"
          variant="outline"
          block
          loading={buying === "PAYMOB"}
          disabled={!!buying}
          onClick={() => buy(chosen.key, "PAYMOB")}
        >
          {PAYMENT.card.cta}
        </Button>
      ) : null}
    </>
  )

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="min-w-0 space-y-6">
        {planOrder ? (
          <Callout tone="warning" title={C.openOrderTitle}>
            {sent ? C.openOrderSent : C.openOrderForPlan}{" "}
            <Link href={`/dashboard/billing/${planOrder.id}`} className="inline-flex items-center font-semibold underline underline-offset-4 max-sm:min-h-11">
              {sent ? C.openOrderFollow : C.openOrderCta}
            </Link>
          </Callout>
        ) : null}

        {planPaid ? <Callout tone="info" title={C.planPaidTitle}>{C.planPaidBody}</Callout> : null}
        {ctx.audiencePlanId && !plan.data && !plan.error ? (
          <div aria-hidden className="h-[4.5rem] animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
        ) : label ? (
          <section aria-label={C.planLabel} className="relative overflow-hidden rounded-2xl border bg-card shadow-card">
            <div className="relative flex items-center gap-4 bg-canvas px-5 py-4">
              <Guilloche
                variant="wave"
                className="pointer-events-none absolute inset-0 size-full text-primary/[0.07]"
              />
              <span
                aria-hidden
                className="relative flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-primary"
              >
                <Target className="size-5" strokeWidth={1.75} />
              </span>
              <div className="relative min-w-0 flex-1">
                <p className="text-meta text-muted-foreground">{C.planLabel}</p>
                <p className="truncate text-h3 font-semibold text-foreground">{label}</p>
              </div>
              {ctx.audiencePlanId ? (
                <Link
                  href={`/start/plan/${ctx.audiencePlanId}`}
                  className="relative hidden shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline sm:inline"
                >
                  {C.planLink}
                </Link>
              ) : null}
            </div>
            {ctx.need ? (
              <p className="border-t px-5 py-3 text-sm text-foreground">
                {C.shortfall(needParts)}{" "}
                <span className="text-muted-foreground">
                  {fit ? PRICING.recommended.shortfallReason : PRICING.recommended.none}
                </span>
              </p>
            ) : null}
          </section>
        ) : ctx.need ? (
          <Callout tone={fit ? "info" : "warning"}>
            {C.shortfall(needParts)} {fit ? PRICING.recommended.shortfallReason : PRICING.recommended.none}
          </Callout>
        ) : null}

        <section aria-labelledby="pick-title" className="space-y-4">
          <div>
            <h2 id="pick-title" className="font-display text-h3 font-bold text-foreground">
              {C.pickTitle}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{C.pickHint}</p>
          </div>
          <PackagePicker
            packages={list}
            selectedKey={chosen.key}
            firstKey={selectedKey}
            recommendedKey={recommendedKey}
            recommendedTag={fit && recommendedKey === fit.key ? PRICING.recommended.badge : C.recommendedTag}
            creditsPerRecord={d.creditsPerRecord}
            aiAvailable={d.aiAvailable === true}
            onSelect={setPicked}
          />
        </section>

        <section aria-labelledby="how-title" className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
          <h2 id="how-title" className="mb-5 font-display text-base font-bold text-foreground">
            {C.howTitle}
          </h2>
          <PaymentTracker autoStart={!!ctx.audiencePlanId} status={null} orientation="auto" />
        </section>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-20">
        <section aria-labelledby="summary-title" className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
          <h2 id="summary-title" className="text-meta font-semibold text-muted-foreground">
            {PAYMENT.summaryTitle}
          </h2>
          <dl className="mt-3 space-y-2.5">
            {label ? <ReceiptRow label={C.rows.campaign} value={<span className="font-sans">{label}</span>} /> : null}
            <ReceiptRow label={C.rows.clients} value={formatNumber(clientsOf(chosen, d.creditsPerRecord))} />
            <ReceiptRow
              label={C.rows.subscription}
              value={<span className="font-sans">{C.rows.subscriptionValue}</span>}
              muted
            />
            <ReceiptRow label={C.rows.method} value={<span className="font-sans">{C.rows.methodValue}</span>} muted />
          </dl>
          <div className="mt-4 flex items-end justify-between gap-3 border-t border-dashed border-border-strong pt-4">
            <span className="pb-1.5 text-sm font-semibold text-foreground">{C.total}</span>
            <span className="num text-price font-bold text-foreground">{amount}</span>
          </div>
          <p className="mt-1 text-meta text-muted-foreground">{C.priceFixed}</p>
          {support?.receiverName ? (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-canvas px-3 py-2.5 text-sm text-foreground">
              <ShieldCheck className="mt-1 size-4 shrink-0 text-success" aria-hidden />{" "}
              {C.receiverLine(support.receiverName)}
            </p>
          ) : null}
          <p className="mt-4 text-meta text-muted-foreground">{CTA_NOTE}</p>
          <div className="mt-3 space-y-2.5">{payButtons}</div>
          <p className="mt-3 text-meta text-muted-foreground">{C.nextStepNote}</p>
          <PayMarks size="sm" className="mt-4" />
        </section>

        <FounderCard whatsappLink={support?.whatsappLink} hours={support?.supportHours} />

      </aside>

      {stickyCta ? (
        <ActionBar label={followButton ? undefined : C.barNote} value={followButton ? undefined : amount}>
          {followButton ?? (
            <Button
              size="xl"
              block
              loading={buying === "VODAFONE_CASH"}
              disabled={!!buying}
              onClick={() => buy(chosen.key)}
            >
              {buying === "VODAFONE_CASH" ? C.busy : C.barCta}
            </Button>
          )}
        </ActionBar>
      ) : null}
    </div>
  )
}
