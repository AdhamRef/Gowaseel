"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import useSWR, { type SWRResponse } from "swr"
import { ArrowLeft, History, Receipt, Wallet } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { egp, ledgerLabel } from "@/components/billing/logic"
import {
  Callout,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingRows,
  Page,
  PageHeader,
  SkeletonBlock,
} from "@/components/kit"
import { OrderStatusBadge } from "@/components/kit/status-badge"
import { ORDER_STATUS, type OrderStatus } from "@/components/kit/status"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Pagination, errorMessage, type Paged } from "@/components/dashboard-app/shared"
import { ResumeBanner } from "@/components/dashboard-app/resume-banner"
import { Checkout, usePlanContext, type PackagesResponse } from "@/components/billing/checkout"
import { PAYMENT, showTrialBalance } from "@/content/copy"
import type { ReturnTo } from "@/server/campaigns/resume"

interface WalletResponse {
  availableCredits: number
  reservedCredits: number
  trialPreviewsUsed: number
  trialRemaining: number
  creditsPerRecord: number
  aiAvailable?: number
  aiReserved?: number
  researchAvailable?: number
  researchReserved?: number
}
interface Tx {
  id: string
  type: string
  unit: string | null
  amount: number
  reservedDelta: number
  availableAfter: number
  reservedAfter: number
  reason: string | null
  createdAt: string
}
interface OrderListItem {
  id: string
  reference: string
  kind: "CREDITS" | "COURSE"
  itemSnapshot: {
    name?: string
    title?: string
    returnTo?: ReturnTo
    audiencePlanId?: string
  } | null
  amountMinor: number
  status: string
  statusLabel?: string
  expiresAt: string
  createdAt: string
}

type Tab = "buy" | "history"
/** Old links used `?tab=…` or `#orders` / `#ledger`: they open the history tab. */
const HISTORY_IDS = new Set(["orders", "ledger"])
const LEGACY_TAB: Record<string, Tab> = {
  packages: "buy",
  ledger: "history",
  orders: "history",
}
const OPEN_ORDER = new Set(["AWAITING_TRANSFER", "PENDING_REVIEW", "NEEDS_INFO"])
const C = PAYMENT.checkout
const TABLE_CARD = "hidden overflow-hidden rounded-xl border bg-card p-5 shadow-card sm:p-6 md:block"
const B = PAYMENT.balance

function signed(n: number) {
  if (n === 0) return "0"
  return `${n > 0 ? "+" : "−"}${formatNumber(Math.abs(n))}`
}

export default function CreditsBillingPage() {
  return (
    <Suspense
      fallback={
        <Page>
          <SkeletonBlock className="h-[7.5rem]" />
        </Page>
      }
    >
      <CreditsBillingView />
    </Suspense>
  )
}

function CreditsBillingView() {
  const params = useSearchParams()
  const { ctx } = usePlanContext()
  const legacyTab = params.get("tab")

  const wallet = useSWR<WalletResponse>("/api/wallet", fetcher)
  const orders = useSWR<{ items: OrderListItem[] }>("/api/payments", fetcher)
  const catalog = useSWR<PackagesResponse>("/api/packages", fetcher)
  const openOrders = orders.data?.items.filter((o) => OPEN_ORDER.has(o.status)) ?? []
  const needsInfo = openOrders.find((o) => o.status === "NEEDS_INFO")

  const [tab, setTab] = useState<Tab>("buy")
  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if ((legacyTab && LEGACY_TAB[legacyTab] === "history") || HISTORY_IDS.has(hash)) {
      setTab("history")
      requestAnimationFrame(() => document.getElementById(hash || "orders")?.scrollIntoView({ block: "start" }))
    }
  }, [legacyTab])

  const isCampaign = !!(ctx.audiencePlanId || ctx.returnTo)
  const w = wallet.data
  const hasBalance = !!w && (w.availableCredits > 0 || w.reservedCredits > 0)
  const hasHistory = (orders.data?.items.length ?? 0) > 0 || hasBalance
  const trial = !!w && showTrialBalance(catalog.data?.trial?.available, w.trialRemaining)

  return (
    <Page className="max-w-[72rem] space-y-6 max-md:pb-32">
      <PageHeader
        title={isCampaign ? C.titlePlan : C.title}
        description={isCampaign ? C.descriptionPlan : C.description}
      />

      <ResumeBanner />

      {wallet.error ? (
        <ErrorState message={errorMessage(wallet.error)} onRetry={() => wallet.mutate()} />
      ) : !w ? (
        <SkeletonBlock className="h-12" />
      ) : hasBalance ? (
        <BalanceCard w={w} aiOn={catalog.data?.aiAvailable === true} trial={trial} />
      ) : !isCampaign ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Wallet className="size-4 shrink-0" aria-hidden /> {B.zeroLine}
          {trial ? <span className="num">· {B.previews(formatNumber(w.trialRemaining))}</span> : null}
        </p>
      ) : null}

      {needsInfo ? (
        <Callout tone="warning" title={C.needsInfoTitle}>
          {PAYMENT.status.NEEDS_INFO.body}{" "}
          <Link href={`/dashboard/billing/${needsInfo.id}`} className="inline-flex items-center font-semibold underline underline-offset-4 max-sm:min-h-11">
            {C.needsInfoCta}
          </Link>
        </Callout>
      ) : openOrders.length && !ctx.audiencePlanId ? (
        <Callout tone="info" title={C.openOrderTitle}>
          {PAYMENT.openOrder[openOrders[0].status] ?? ""}.{" "}
          <Link href={`/dashboard/billing/${openOrders[0].id}`} className="inline-flex items-center font-semibold underline underline-offset-4 max-sm:min-h-11">
            {openOrders[0].status === "PENDING_REVIEW" ? C.openOrderFollow : C.openOrderCta}
          </Link>
        </Callout>
      ) : null}

      {hasHistory ? (
        <SegmentedTabs<Tab>
          label="رصيدك"
          value={tab}
          onChange={setTab}
          options={[
            { value: "buy", label: B.tabs.buy },
            { value: "history", label: B.tabs.history },
          ]}
        />
      ) : null}

      <div id="buy" role={hasHistory ? "tabpanel" : undefined} hidden={tab !== "buy"} className="scroll-mt-6">
        <Checkout openOrders={openOrders} stickyCta={isCampaign || !hasBalance} />
      </div>

      {hasHistory ? (
        <div role="tabpanel" hidden={tab !== "history"} className="space-y-8">
          <section id="orders" aria-labelledby="orders-title" className="scroll-mt-6 space-y-3">
            <h2 id="orders-title" className="text-h3 font-semibold text-foreground">
              {B.ordersTitle}
            </h2>
            <OrdersTable orders={orders} onBuy={() => setTab("buy")} />
          </section>
          <section id="ledger" aria-labelledby="ledger-title" className="scroll-mt-6 space-y-3">
            <h2 id="ledger-title" className="text-h3 font-semibold text-foreground">
              {B.ledgerTitle}
            </h2>
            {tab === "history" ? <Ledger /> : null}
          </section>
        </div>
      ) : null}
    </Page>
  )
}

/** Returning user: one balance summary in clients, the extras only when they exist and AI is on. */
function BalanceCard({ w, aiOn, trial }: { w: WalletResponse; aiOn: boolean; trial: boolean }) {
  const clients = Math.floor(w.availableCredits / Math.max(1, w.creditsPerRecord))
  const reserved = Math.floor(w.reservedCredits / Math.max(1, w.creditsPerRecord))
  const extras = [
    reserved ? B.reserved(formatNumber(reserved)) : null,
    aiOn && w.aiAvailable ? B.messages(formatNumber(w.aiAvailable)) : null,
    aiOn && w.researchAvailable ? B.siteReads(formatNumber(w.researchAvailable)) : null,
    trial ? B.previews(formatNumber(w.trialRemaining)) : null,
  ].filter(Boolean)
  return (
    <section
      aria-label={B.title}
      className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-5 shadow-card"
    >
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
        <Wallet className="size-5" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-meta text-muted-foreground">{B.title}</p>
        <p className="text-foreground">
          <span className="num text-kpi font-semibold">{formatNumber(clients)}</span>{" "}
          <span className="text-sm text-muted-foreground">{B.unit}</span>
        </p>
        {extras.length ? <p className="num mt-0.5 text-meta text-muted-foreground">{extras.join(" · ")}</p> : null}
      </div>
      {clients > 0 ? (
        <Button asChild size="lg" variant="outline" className="max-sm:w-full">
          <Link href="/dashboard/campaigns/new">
            {PAYMENT.newCampaignCta} <ArrowLeft aria-hidden />
          </Link>
        </Button>
      ) : null}
    </section>
  )
}

function OrdersTable({ orders, onBuy }: { orders: SWRResponse<{ items: OrderListItem[] }>; onBuy: () => void }) {
  const { data, error, mutate } = orders
  if (error) return <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
  if (!data) return <LoadingRows rows={4} />
  if (data.items.length === 0)
    return (
      <EmptyState
        title={B.ordersEmpty}
        description={B.ordersEmptyBody}
        icon={<Receipt />}
        action={
          <Button variant="outline" onClick={onBuy}>
            {B.tabs.buy}
          </Button>
        }
      />
    )
  const row = (o: OrderListItem) => {
    const status = (o.status in ORDER_STATUS ? o.status : "CANCELLED") as OrderStatus
    const item = o.itemSnapshot?.name ?? o.itemSnapshot?.title ?? (o.kind === "COURSE" ? "الكورس" : "باقة")
    const campaign = o.itemSnapshot?.returnTo?.label
    return { status, item, campaign, open: OPEN_ORDER.has(o.status) }
  }
  return (
    <>
      <div className={TABLE_CARD}>
        <DataTable caption="طلبات الدفع" head={[...B.ordersHead]}>
          {data.items.map((o) => {
            const r = row(o)
            return (
              <tr key={o.id}>
                <td>
                  <Link
                    href={`/dashboard/billing/${o.id}`}
                    className="font-semibold text-foreground underline-offset-4 hover:underline"
                  >
                    {r.item}
                  </Link>
                  {r.campaign ? (
                    <p className="mt-0.5 text-meta text-muted-foreground">{PAYMENT.forCampaign(r.campaign)}</p>
                  ) : null}
                  <p className="num mt-0.5 text-meta text-muted-foreground">
                    <bdi dir="ltr">{o.reference}</bdi>
                  </p>
                </td>
                <td className="whitespace-nowrap text-muted-foreground">{formatDate(o.createdAt)}</td>
                <td className="num whitespace-nowrap font-semibold text-foreground">{egp(o.amountMinor)}</td>
                <td>
                  <OrderStatusBadge status={r.status} />
                </td>
                <td className="text-end">
                  <Button asChild size="sm" variant={r.open ? "default" : "ghost"}>
                    <Link href={`/dashboard/billing/${o.id}`}>{r.open ? B.continue : B.details}</Link>
                  </Button>
                </td>
              </tr>
            )
          })}
        </DataTable>
      </div>
      <ul className="grid gap-3 md:hidden">
        {data.items.map((o) => {
          const r = row(o)
          return (
            <li key={o.id}>
              <Link
                href={`/dashboard/billing/${o.id}`}
                className="block rounded-xl border bg-card p-4 shadow-card transition-colors duration-[var(--dur-1)] hover:border-border-strong"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold text-foreground">{r.item}</span>
                    <span className="num block text-meta text-muted-foreground">
                      <bdi dir="ltr">{o.reference}</bdi>
                    </span>
                  </span>
                  <OrderStatusBadge status={r.status} />
                </span>
                <span className="mt-3 flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{formatDate(o.createdAt, false)}</span>
                  <span className="num font-semibold text-foreground">{egp(o.amountMinor)}</span>
                </span>
                {r.open ? (
                  <span
                    className={cn(
                      "mt-3 flex h-11 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground",
                    )}
                  >
                    {B.continue}
                  </span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Ledger() {
  const [page, setPage] = useState(1)
  const txs = useSWR<Paged<Tx>>(`/api/wallet/transactions?page=${page}&pageSize=25`, fetcher, {
    keepPreviousData: true,
  })
  if (txs.error) return <ErrorState message={errorMessage(txs.error)} onRetry={() => txs.mutate()} />
  if (!txs.data) return <LoadingRows rows={5} />
  if (txs.data.items.length === 0)
    return <EmptyState title={B.ledgerEmpty} description={B.ledgerEmptyBody} icon={<History />} />
  return (
    <>
      <div className={TABLE_CARD}>
        <DataTable caption={B.ledgerTitle} head={[...B.ledgerHead]}>
          {txs.data.items.map((t) => (
            <tr key={t.id}>
              <td>
                <p className="font-semibold text-foreground">{ledgerLabel(t.type, t.unit)}</p>
                {t.reason ? <p className="mt-0.5 text-meta text-muted-foreground">{t.reason}</p> : null}
              </td>
              <td className="whitespace-nowrap text-muted-foreground">{formatDate(t.createdAt)}</td>
              <td
                dir="ltr"
                className={cn(
                  "num text-end font-semibold",
                  t.amount > 0 ? "text-success-ink" : t.amount < 0 ? "text-destructive-ink" : "text-muted-foreground",
                )}
              >
                {signed(t.amount)}
              </td>
              <td dir="ltr" className="num text-end text-muted-foreground">
                {signed(t.reservedDelta)}
              </td>
              <td className="num whitespace-nowrap text-muted-foreground">
                {B.after(formatNumber(t.availableAfter), formatNumber(t.reservedAfter))}
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <ul className="divide-y rounded-xl border bg-card shadow-card md:hidden">
        {txs.data.items.map((t) => (
          <li key={t.id} className="flex items-start justify-between gap-3 p-4">
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">{ledgerLabel(t.type, t.unit)}</span>
              <span className="block text-meta text-muted-foreground">{formatDate(t.createdAt)}</span>
            </span>
            <span
              dir="ltr"
              className={cn(
                "num shrink-0 font-semibold",
                t.amount > 0 ? "text-success-ink" : t.amount < 0 ? "text-destructive-ink" : "text-muted-foreground",
              )}
            >
              {signed(t.amount)}
            </span>
          </li>
        ))}
      </ul>
      <Pagination page={txs.data.page} pageSize={txs.data.pageSize} total={txs.data.total} onPage={setPage} />
    </>
  )
}
