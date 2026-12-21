"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR, { type SWRResponse } from "swr"
import { toast } from "sonner"
import { ArrowLeft, Check, Coins, CreditCard, History, Lock, Receipt, Search, Sparkles, Wallet } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber, ORDER_STATUS, TX_TYPE } from "@/lib/client/format"
import { Callout, DataTable, EmptyState, ErrorState, KpiCard, LoadingRows, Page, PageHeader, Panel, SkeletonBlock, StatusPill, Steps } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Pagination, RailList, errorMessage, type Paged } from "@/components/dashboard-app/shared"
import { ResumeBanner } from "@/components/dashboard-app/resume-banner"
import { PAYMENT, POLICY, PRICING } from "@/content/copy"
import { recommendPackage } from "@/server/campaigns/recommend"
import { sanitizeReturnTo, type ReturnTo } from "@/server/campaigns/resume"
import { pixel, track } from "@/lib/client/track"
import { checkoutEventId } from "@/server/analytics/events"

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
  amount: number
  reservedDelta: number
  availableAfter: number
  reservedAfter: number
  reason: string | null
  createdAt: string
}
interface PackagesResponse {
  checkoutEnabled: boolean
  cardEnabled?: boolean
  aiAvailable?: boolean
  creditsPerRecord: number
  packages: { key: string; name: string; description: string | null; priceMinor: number; currency: string; credits: number; aiInsights: number; deepResearch: number; exportAllowed: boolean }[]
}
interface OrderListItem {
  id: string
  reference: string
  kind: "CREDITS" | "COURSE"
  itemSnapshot: { name?: string; title?: string; returnTo?: ReturnTo } | null
  amountMinor: number
  status: string
  statusLabel?: string
  expiresAt: string
  createdAt: string
}

/** Old links used `?tab=…`; sections are now on one page, so map them to anchors. */
const LEGACY_TAB: Record<string, string> = { packages: "buy", ledger: "ledger", orders: "orders" }
const OPEN_ORDER = new Set(["AWAITING_TRANSFER", "PENDING_REVIEW", "NEEDS_INFO"])

function signed(n: number) {
  if (n === 0) return "0"
  return `${n > 0 ? "+" : "−"}${formatNumber(Math.abs(n))}`
}

export default function CreditsBillingPage() {
  return (
    <Suspense fallback={<Page><SkeletonBlock className="h-[7.5rem]" /></Page>}>
      <CreditsBillingView />
    </Suspense>
  )
}

function CreditsBillingView() {
  const params = useSearchParams()
  const legacyTab = params.get("tab")

  const wallet = useSWR<WalletResponse>("/api/wallet", fetcher)
  const orders = useSWR<{ items: OrderListItem[] }>("/api/payments", fetcher)
  const openOrders = orders.data?.items.filter((o) => OPEN_ORDER.has(o.status)) ?? []

  useEffect(() => {
    // Coming from the builder / pricing with a package or campaign in mind → jump to the packages.
    const id = legacyTab ? LEGACY_TAB[legacyTab] : params.get("package") || params.get("leads") || params.get("returnTo") ? "buy" : null
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" })
  }, [legacyTab, params])

  return (
    <Page className="space-y-10">
      <div className="space-y-6">
        <PageHeader
          icon={<Coins />}
          hue="coral"
          title="رصيدك والباقات"
          description="رصيد الشركات والتحليلات، الباقات، طلبات الدفع وحركة الرصيد. بتدفع بس على الشركات المؤهلة اللي بتتسلملك."
          actions={
            <Button asChild variant="outline">
              <a href="#ledger">
                <History aria-hidden /> حركة الرصيد
              </a>
            </Button>
          }
        />

        <ResumeBanner />

        {wallet.error ? (
          <ErrorState message={errorMessage(wallet.error)} onRetry={() => wallet.mutate()} />
        ) : !wallet.data ? (
          <SkeletonBlock className="h-[6.5rem]" />
        ) : (
          <section aria-label="ملخص الرصيد" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <KpiCard
              label="رصيد الشركات"
              value={formatNumber(wallet.data.availableCredits)}
              hue="emerald"
              icon={<Wallet />}
              hint={wallet.data.creditsPerRecord === 1 ? "كريدت لكل شركة مؤهلة بتتسلم" : `${formatNumber(wallet.data.creditsPerRecord)} كريدت لكل شركة مؤهلة بتتسلم`}
            />
            <KpiCard label="محجوز" value={formatNumber(wallet.data.reservedCredits)} hue="blue" icon={<Lock />} hint="لحملة شغالة — اللي ماتستخدمش بيرجع تلقائيًا" />
            <KpiCard
              label="معاينة مجانية"
              value={formatNumber(wallet.data.trialRemaining)}
              hue="violet"
              icon={<Sparkles />}
              hint={`فاضلين · استخدمت ${formatNumber(wallet.data.trialPreviewsUsed)}`}
            />
            <KpiCard label="رصيد التحليلات" value={formatNumber(wallet.data.aiAvailable ?? 0)} hue="magenta" icon={<Sparkles />} hint={wallet.data.aiReserved ? `${formatNumber(wallet.data.aiReserved)} محجوز لحملة شغالة` : "فكرة بيع + رسالة بداية لكل شركة"} />
            <KpiCard label="بحث متعمق" value={formatNumber(wallet.data.researchAvailable ?? 0)} hue="teal" icon={<Search />} hint={wallet.data.researchReserved ? `${formatNumber(wallet.data.researchReserved)} محجوز` : "قراءة موقع الشركة نفسها"} />
          </section>
        )}

        {wallet.data && wallet.data.availableCredits >= wallet.data.creditsPerRecord ? <BalanceEnables w={wallet.data} /> : null}

        {openOrders.some((o) => o.status === "NEEDS_INFO") ? (
          <Callout tone="warning" title="عندك طلب محتاج معلومات إضافية">
            راجع الطلب ورد على الملاحظة عشان نقدر نفعّل باقتك.{" "}
            <a href="#orders" className="rounded-sm font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
              افتح الطلبات
            </a>
          </Callout>
        ) : openOrders.length ? (
          <Callout tone="info" title={`عندك ${formatNumber(openOrders.length)} طلب دفع مفتوح`}>
            كمّل خطوات التحويل ورفع الإثبات من{" "}
            <a href="#orders" className="rounded-sm font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
              سجل الطلبات
            </a>
            .
          </Callout>
        ) : null}
      </div>

      <section id="buy" aria-labelledby="buy-title" className="scroll-mt-6 space-y-4">
        <SectionHead id="buy-title" title="اختار باقة" description="اختار باقة وحوّل بفودافون كاش — الباقة بتتفعل بعد ما نراجع التحويل." />
        <BuyCredits />
      </section>

      <section id="orders" aria-labelledby="orders-title" className="scroll-mt-6 space-y-4">
        <SectionHead id="orders-title" title="سجل الطلبات" description="التفعيل بيحصل بعد المراجعة اليدوية للتحويل." />
        <OrdersTable orders={orders} />
      </section>

      <section id="ledger" aria-labelledby="ledger-title" className="scroll-mt-6 space-y-4">
        <SectionHead id="ledger-title" title="حركة الرصيد" description="كل إضافة أو خصم أو حجز على رصيد الشركات." />
        <Ledger />
      </section>
    </Page>
  )
}

/** Campaign context passed by the builder: shortfall (leads/ai/research), return target and preselected package. */
function useBuyContext() {
  const params = useSearchParams()
  const num = (k: string) => {
    const v = Number(params.get(k))
    return Number.isInteger(v) && v > 0 && v <= 100000 ? v : 0
  }
  const need = { leads: num("leads"), ai: num("ai"), research: num("research") }
  const hasNeed = need.leads + need.ai + need.research > 0
  const returnTo = sanitizeReturnTo({ path: params.get("returnTo"), label: params.get("campaign") })
  const plan = params.get("plan")
  // A saved audience plan: the paid campaign runs that plan right after the payment is confirmed.
  const audiencePlanId = plan && /^[a-f0-9]{24}$/.test(plan) ? plan : null
  return { need: hasNeed ? need : null, returnTo, packageKey: params.get("package"), audiencePlanId }
}

function BuyCredits() {
  const router = useRouter()
  const pkgs = useSWR<PackagesResponse>("/api/packages", fetcher)
  const ctx = useBuyContext()
  const [buying, setBuying] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const keys = useRef<Record<string, string>>({})

  useEffect(() => {
    const list = pkgs.data?.packages
    if (!list?.length) return
    const rec = ctx.need ? recommendPackage(list, ctx.need)?.key ?? "none" : "none"
    track("package_viewed", { placement: "credits", packageKeys: list.map((p) => p.key), recommended: rec }, { once: `package_viewed:credits:${rec}` })
  }, [pkgs.data, ctx.need])

  async function buy(packageKey: string, gateway: "VODAFONE_CASH" | "PAYMOB" = "VODAFONE_CASH") {
    if (buying) return
    const k = `${packageKey}:${gateway}`
    keys.current[k] ??= newIdempotencyKey()
    setBuying(packageKey)
    track("package_selected", { packageKey, placement: ctx.returnTo ? "credits-campaign" : "credits" })
    try {
      const res = await api<{ order: { id: string; amountMinor: number; currency: string } }>("/api/checkout", {
        body: { kind: "CREDITS", packageKey, gateway, ...(ctx.returnTo ? { returnTo: ctx.returnTo } : {}), ...(ctx.audiencePlanId ? { audiencePlanId: ctx.audiencePlanId } : {}) },
        idempotencyKey: keys.current[k],
      })
      pixel("InitiateCheckout", { value: res.order.amountMinor / 100, currency: res.order.currency }, checkoutEventId(res.order.id))
      if (gateway === "PAYMOB") {
        // Hosted checkout; the order becomes paid only from the gateway's verified callback.
        const s = await api<{ redirectUrl: string }>("/api/checkout/paymob", { body: { orderId: res.order.id } })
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
  if (!pkgs.data) return <LoadingRows rows={3} />
  if (!pkgs.data.checkoutEnabled)
    return (
      <Callout tone="warning" title="الدفع متوقف مؤقتًا">
        نعتذر — الشحن مش متاح دلوقتي. <Link href="/contact?topic=SUPPORT" className="font-semibold underline">تواصل معانا</Link> لو محتاج رصيد بشكل عاجل.
      </Callout>
    )
  if (pkgs.data.packages.length === 0)
    return (
      <Panel>
        <EmptyState title="مفيش باقات متاحة حاليًا" description="ارجع تاني قريب أو تواصل معانا." icon={<CreditCard className="text-orange-300" />} />
      </Panel>
    )

  const list = pkgs.data.packages
  // "Best value" = lowest price per credit, only meaningful with 2+ packages.
  const perCredit = (p: (typeof list)[number]) => (p.credits ? p.priceMinor / p.credits : Infinity)
  // A campaign shortfall from the builder wins: recommend what covers it.
  const fit = ctx.need ? recommendPackage(list, ctx.need) : null
  const best = !ctx.need && list.length > 1 ? list.reduce((a, b) => (perCredit(b) < perCredit(a) ? b : a)).key : null

  const recordsOf = (p: (typeof list)[number]) => Math.floor(p.credits / Math.max(1, pkgs.data!.creditsPerRecord))
  const chosen =
    list.find((p) => p.key === picked) ?? list.find((p) => p.key === fit?.key) ?? list.find((p) => p.key === ctx.packageKey) ?? list.find((p) => p.key === best) ?? list[0]

  return (
    <div className="space-y-5">
      {ctx.returnTo || ctx.need ? (
        <Callout tone={ctx.need && !fit ? "warning" : "info"} title={ctx.returnTo ? PAYMENT.forCampaign(ctx.returnTo.label) : undefined}>
          {ctx.need ? (
            <span className="block">
              ناقصك للحملة دي:{" "}
              {[ctx.need.leads ? `${formatNumber(ctx.need.leads)} كريدت` : null, ctx.need.ai ? `${formatNumber(ctx.need.ai)} تحليل` : null, ctx.need.research ? `${formatNumber(ctx.need.research)} بحث متعمق` : null]
                .filter(Boolean)
                .join(" · ")}
              . {fit ? PRICING.recommended.shortfallReason : PRICING.recommended.none}
            </span>
          ) : null}
          {ctx.returnTo ? <span className="mt-1 block">{PAYMENT.afterApproval}</span> : null}
        </Callout>
      ) : null}
      {pkgs.data.aiAvailable === false && list.some((p) => p.aiInsights > 0) ? (
        <Callout tone="info" title="تحليلات الذكاء الاصطناعي لسه مش شغالة">
          رصيد التحليلات اللي في الباقة بيتضاف لحسابك ومش بينتهي، وتقدر تستخدمه أول ما الخدمة تتفعل. لحد ده الوقت حملاتك بتطلع «بيانات فقط».
        </Callout>
      ) : null}
      <ul aria-label="الباقات" className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))]">
        {list.map((p) => {
          const on = p.key === chosen.key
          const isBest = p.key === best
          const isFit = p.key === fit?.key
          return (
            <li
              key={p.key}
              className={cn(
                "card-sheen relative flex flex-col rounded-xl border bg-card p-4 transition-shadow",
                isBest || isFit ? "border-gradient border-transparent" : "hover-gradient border-border",
                on && "ring-2 ring-link ring-offset-2 ring-offset-canvas",
              )}
            >
              {isBest || isFit ? <span aria-hidden className="glow-violet pointer-events-none absolute inset-0 -z-10 rounded-[inherit]" /> : null}
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-semibold text-foreground">{p.name}</p>
                {isFit ? (
                  <span className="shrink-0 rounded-full bg-mint/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-mint-ink">{PRICING.recommended.badge}</span>
                ) : isBest ? (
                  <span className="shrink-0 rounded-full bg-cta/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-link-ink ring-1 ring-inset ring-cta/25">أقل سعر للكريدت</span>
                ) : null}
              </div>
              <p className="mt-4 text-[1.75rem] font-semibold leading-none tracking-tight text-foreground tabular-nums">
                {formatNumber(p.credits)}
                <span className="ms-1.5 text-[0.8125rem] font-normal text-muted-foreground">كريدت</span>
              </p>
              <p className="mt-3 text-[0.9375rem] font-semibold text-foreground tabular-nums">{formatEgp(p.priceMinor)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                {formatNumber(recordsOf(p))} شركة · {formatEgp(Math.round(perCredit(p)))} للكريدت
              </p>
              {p.aiInsights || p.deepResearch ? (
                <p className="mt-2 text-xs leading-5 text-foreground">
                  {p.aiInsights ? `${formatNumber(p.aiInsights)} فكرة بيع + رسالة` : null}
                  {p.aiInsights && p.deepResearch ? " · " : null}
                  {p.deepResearch ? `${formatNumber(p.deepResearch)} بحث متعمق` : null}
                </p>
              ) : null}
              {p.description ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{p.description}</p> : null}
              <div className="mt-auto pt-4">
                <Button variant={on ? "soft" : "outline"} className="w-full" aria-pressed={on} onClick={() => setPicked(p.key)}>
                  {on ? (
                    <>
                      <Check aria-hidden /> متختارة
                    </>
                  ) : (
                    "اختار"
                  )}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>

      <Panel padded={false}>
        <div className="border-b border-border px-4 py-3.5">
          <Steps steps={[...PAYMENT.steps]} current={0} />
        </div>
        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="p-4 md:border-e md:border-border">
            <p className="text-sm font-semibold text-foreground">ملخص الطلب</p>
            <div className="mt-3">
              <RailList
                items={[
                  ["الباقة", chosen.name],
                  ["رصيد الشركات", `${formatNumber(chosen.credits)} كريدت (${formatNumber(recordsOf(chosen))} شركة)`],
                  ...(chosen.aiInsights ? [["رصيد التحليلات", formatNumber(chosen.aiInsights)] as [string, string]] : []),
                  ...(chosen.deepResearch ? [["بحث متعمق", formatNumber(chosen.deepResearch)] as [string, string]] : []),
                  ...(ctx.returnTo ? [["الحملة", ctx.returnTo.label] as [string, string]] : []),
                  ["طريقة الدفع", "فودافون كاش · دفعة واحدة"],
                  [PRICING.total, <span key="t" className="text-base font-semibold">{formatEgp(chosen.priceMinor)}</span>],
                ]}
              />
            </div>
            {pkgs.data?.cardEnabled ? (
              <Button className="mt-4 w-full" size="lg" onClick={() => buy(chosen.key, "PAYMOB")} disabled={!!buying}>
                {buying === chosen.key ? "بنجهز الطلب..." : "ادفع بالكارت أو المحفظة"}
                {buying !== chosen.key ? <ArrowLeft aria-hidden /> : null}
              </Button>
            ) : null}
            <Button className="mt-4 w-full" size="lg" variant={pkgs.data?.cardEnabled ? "outline" : "default"} onClick={() => buy(chosen.key)} disabled={!!buying}>
              {buying === chosen.key ? "بنجهز الطلب..." : pkgs.data?.cardEnabled ? "ادفع بفودافون كاش" : ctx.returnTo ? "اشتري الباقة دي وكمّل حملتك" : "اشتري الباقة دي"}
              {buying !== chosen.key ? <ArrowLeft aria-hidden /> : null}
            </Button>
            <p className="mt-2 text-center text-xs leading-5 text-muted-foreground">
              {POLICY.noExpiry} {PRICING.page.priceNote}
            </p>
          </div>
          <div className="border-t border-border p-4 md:border-t-0">
            <p className="text-sm font-semibold text-foreground">إزاي الدفع بيتم؟</p>
            <p className="mt-0.5 text-xs text-muted-foreground">فودافون كاش — مراجعة يدوية، مش فوري</p>
            <ol className="mt-3 space-y-3">
              {[
                ["1", "اختار باقة", "بنعملك طلب دفع برقم مرجعي."],
                ["2", "حوّل المبلغ", "على رقم فودافون كاش اللي هيظهرلك."],
                ["3", "ارفع الإثبات", "صورة التحويل أو رقم العملية."],
                ["4", "نراجع ونفعّل", "الباقة بتتفعل بعد ما نتأكد إن التحويل وصل — المراجعة يدوية ومش فورية."],
              ].map(([n, t, d]) => (
                <li key={n} className="flex gap-2.5">
                  <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-input bg-card text-[0.6875rem] font-semibold text-muted-foreground">
                    {formatNumber(Number(n))}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.8125rem] font-medium text-foreground">{t}</p>
                    <p className="text-xs leading-5 text-muted-foreground">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Panel>
    </div>
  )
}

function OrdersTable({ orders }: { orders: SWRResponse<{ items: OrderListItem[] }> }) {
  const { data, error, mutate } = orders
  return (
    <Panel>
      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : !data ? (
        <LoadingRows rows={4} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="مفيش طلبات دفع"
          description="لما تختار باقة، طلب الدفع وحالته هيظهروا هنا."
          icon={<Receipt className="text-amber-300" />}
          action={
            <Button asChild variant="outline" size="sm">
              <a href="#buy">اختار باقة</a>
            </Button>
          }
        />
      ) : (
        <DataTable caption="سجل طلبات الدفع" head={["الطلب", "التاريخ", "المبلغ", "الحالة", ""]}>
          {data.items.map((o) => {
            const st = ORDER_STATUS[o.status] ?? { label: o.statusLabel ?? o.status, tone: "neutral" as const }
            const item = o.itemSnapshot?.name ?? o.itemSnapshot?.title ?? (o.kind === "COURSE" ? "الكورس" : "باقة")
            const campaign = o.itemSnapshot?.returnTo?.label
            const open = OPEN_ORDER.has(o.status)
            return (
              <tr key={o.id}>
                <td>
                  <Link href={`/dashboard/billing/${o.id}`} className="font-medium text-foreground hover:underline">
                    {item}
                  </Link>
                  {campaign ? <p className="mt-0.5 text-xs text-muted-foreground">{PAYMENT.forCampaign(campaign)}</p> : null}
                  <p className="mt-0.5 text-start font-mono text-xs text-muted-foreground" dir="ltr">{o.reference}</p>
                </td>
                <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(o.createdAt)}</td>
                <td className="font-medium tabular-nums text-foreground">{formatEgp(o.amountMinor)}</td>
                <td>
                  <StatusPill label={st.label} tone={st.tone} dot />
                </td>
                <td className="text-end">
                  <Button asChild size="sm" variant={open ? "soft" : "ghost"}>
                    <Link href={`/dashboard/billing/${o.id}`}>{open ? "كمّل" : "التفاصيل"}</Link>
                  </Button>
                </td>
              </tr>
            )
          })}
        </DataTable>
      )}
    </Panel>
  )
}

function Ledger() {
  const [page, setPage] = useState(1)
  const txs = useSWR<Paged<Tx>>(`/api/wallet/transactions?page=${page}&pageSize=25`, fetcher, { keepPreviousData: true })

  return (
    <Panel>
      {txs.error ? (
        <ErrorState message={errorMessage(txs.error)} onRetry={() => txs.mutate()} />
      ) : !txs.data ? (
        <LoadingRows rows={5} />
      ) : txs.data.items.length === 0 ? (
        <EmptyState
          title="مفيش حركات لسه"
          description="أول ما تشتري باقة أو تبدأ حملة، الحركات هتظهر هنا."
          icon={<History className="text-link-ink" />}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/campaigns/new">ابدأ حملة</Link>
            </Button>
          }
        />
      ) : (
        <>
          <DataTable caption="سجل حركة الرصيد" head={["الحركة", "التاريخ", "المتاح", "المحجوز", "الرصيد بعدها"]}>
            {txs.data.items.map((t) => (
              <tr key={t.id}>
                <td>
                  <p className="font-medium text-foreground">{TX_TYPE[t.type] ?? t.type}</p>
                  {t.reason ? <p className="mt-0.5 text-xs text-muted-foreground">{t.reason}</p> : null}
                </td>
                <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(t.createdAt)}</td>
                <td dir="ltr" className={`text-end font-semibold tabular-nums ${t.amount > 0 ? "text-emerald-400" : t.amount < 0 ? "text-rose-400" : "text-muted-foreground"}`}>
                  {signed(t.amount)}
                </td>
                <td dir="ltr" className="text-end tabular-nums text-muted-foreground">{signed(t.reservedDelta)}</td>
                <td className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                  متاح {formatNumber(t.availableAfter)} · محجوز {formatNumber(t.reservedAfter)}
                </td>
              </tr>
            ))}
          </DataTable>
          <Pagination page={txs.data.page} pageSize={txs.data.pageSize} total={txs.data.total} onPage={setPage} />
        </>
      )}
    </Panel>
  )
}

function SectionHead({ id, title, description }: { id: string; title: string; description?: string }) {
  return (
    <div>
      <h2 id={id} className="text-[0.9375rem] font-semibold text-foreground">
        {title}
      </h2>
      {description ? <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{description}</p> : null}
    </div>
  )
}

/** What the current balance can do — outcomes, not credit mechanics (spec §12). */
function BalanceEnables({ w }: { w: WalletResponse }) {
  const companies = Math.floor(w.availableCredits / Math.max(1, w.creditsPerRecord))
  const withAi = Math.min(companies, w.aiAvailable ?? 0)
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
      <p className="min-w-0 flex-1 text-sm text-foreground">
        رصيدك الحالي يكفي حملة لحد <strong className="tabular-nums">{formatNumber(companies)}</strong> شركة
        {withAi ? (
          <>
            ، منهم <strong className="tabular-nums">{formatNumber(withAi)}</strong> بفكرة بيع ورسالة بداية
          </>
        ) : null}
        .
      </p>
      <Button asChild size="sm">
        <Link href="/dashboard/campaigns/new">
          {PAYMENT.newCampaignCta} <ArrowLeft aria-hidden />
        </Link>
      </Button>
    </div>
  )
}
