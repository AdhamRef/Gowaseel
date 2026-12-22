"use client"

import Link from "next/link"
import useSWR from "swr"
import type { ReactNode } from "react"
import { Activity, AlertTriangle, ChevronLeft, CircleCheck, CreditCard, GitMerge, HelpCircle, Hourglass, Mail } from "lucide-react"
import { ActivityFeed, DetailList, EmptyState, ErrorState, HueDot, KpiStrip, Page, PageHeader, Panel, PanelLink, SkeletonBlock, StatusPill, cardBase, focusRing, type ActivityItem, type Hue, type KpiItem } from "@/components/kit"
import { BarChart } from "@/components/kit/chart"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { RecordTable, RowLink } from "@/components/admin-app/table-helpers"
import { WaitChip, type RecoveryResponse } from "@/components/admin-app/payment-queue"
import { adminOrderStatus, counted, hasEnoughMonths, orderHref, type WaitLevel } from "@/components/admin-app/queue-logic"
import { auditActionLabel, auditEntityLabel, auditHref, auditTone, foldAudit, type AuditTone } from "@/components/admin-app/audit-labels"

type Trend = { value: number; direction: "up" | "down" | "flat" }
interface PaymentQueue {
  pendingReview: number
  needsInfo: number
  oldestWaitingMinutes: number | null
  oldestLevel: WaitLevel
  oldestOrderId: string | null
}
interface OrderRow {
  id: string
  reference: string
  kind: string
  amountMinor: number
  status: string
  flags: string[]
  updatedAt: string
  user: { name: string | null; email: string } | null
}
interface AdminDash {
  kpis: { revenueMonthMinor: number; revenueTrendMinor: Trend; users: number; usersTrend: Trend; delivered7d: number; deliveredTrend: Trend; activeJobs: number; failedJobs7d: number }
  series: { month: string; value: number; orders: number }[]
  queue: { driver: string; ok: boolean }
  paymentQueue: PaymentQueue
  orders: OrderRow[]
  audit: { id: string; action: string; entity: string; entityId?: string | null; createdAt: string; byUser: { name: string | null; email: string } | null }[]
}

/** Same key the app shell polls for nav badges: SWR dedupes the request. */
interface AdminOverview {
  failedJobs7d: number
  openContacts: number
  mergeCandidates: number
  prospecting?: {
    creditsSold: number
    creditsConsumed: number
    aiInsightsSold: number
    aiInsightsConsumed: number
    delivered: number
    insights: number
    aiCostEgp: number
    scrapingCostEgp: number
    costPerDeliveredLeadEgp: number | null
    campaigns: number
    aiCampaigns: number
    avgCostPerCampaignEgp: number | null
  }
}

const egpFloat = (n: number) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n)} ج.م`
const monthFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { month: "short", timeZone: "UTC" })
const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number)
  return monthFmt.format(new Date(Date.UTC(y, m - 1, 1)))
}
const chip = (t: Trend, fmt: (n: number) => string) => (t.direction === "flat" ? undefined : { value: fmt(t.value), direction: t.direction })
const FEED_HUE: Record<AuditTone, NonNullable<ActivityItem["tag"]>["hue"]> = { success: "emerald", warning: "amber", danger: "amber", info: "navy", neutral: "slate" }

/** The one card that matters most: who sent money and is waiting. */
function PaymentsHero({ q }: { q: PaymentQueue }) {
  const n = q.pendingReview
  if (!n)
    return (
      <section className={cn(cardBase, "flex items-center gap-4 p-5 sm:p-6")}>
        <CircleCheck className="size-10 shrink-0 text-success" strokeWidth={1.5} aria-hidden />
        <div>
          <h2 className="text-base font-semibold text-foreground">كل التحويلات اتراجعت</h2>
          <p className="text-sm text-muted-foreground">أول ما عميل يرفع صورة تحويل هتلاقيها هنا.</p>
        </div>
      </section>
    )
  return (
    <section aria-labelledby="pay-hero" className={cn(cardBase, "flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6")}>
      <div className="flex items-start gap-4 sm:items-center sm:gap-5">
        <span className="num font-display text-price font-semibold leading-none text-foreground" aria-hidden>{formatNumber(n)}</span>
        <div className="min-w-0">
          <h2 id="pay-hero" className="text-h3 font-semibold text-foreground">
            <span className="sr-only">{formatNumber(n)} </span>
            {n === 1 ? "تحويل مستني مراجعتك" : n === 2 ? "تحويلين مستنيين مراجعتك" : n <= 10 ? "تحويلات مستنية مراجعتك" : "تحويل مستني مراجعتك"}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            الأقدم مستني
            {q.oldestWaitingMinutes !== null ? <WaitChip minutes={q.oldestWaitingMinutes} level={q.oldestLevel} /> : null}
          </div>
        </div>
      </div>
      <Button asChild size="lg" className="max-sm:w-full">
        <Link href={q.oldestOrderId ? orderHref(q.oldestOrderId) : "/admin/payments"}>
          ابدأ بالأقدم <ChevronLeft aria-hidden />
        </Link>
      </Button>
    </section>
  )
}

interface Todo {
  label: string
  hint: string
  count: number | undefined
  href: string
  hue: Hue
  icon: ReactNode
}

function TodoList({ items }: { items: Todo[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((a) => (
        <li key={a.label}>
          <Link href={a.href} className={cn("flex min-h-16 items-center gap-3 px-5 py-3 transition-colors hover:bg-canvas sm:px-6", focusRing)}>
            <HueDot hue={a.hue} icon={a.icon} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{a.label}</span>
              <span className="block text-meta text-muted-foreground">{a.hint}</span>
            </span>
            <span className="num text-base font-semibold text-foreground">{formatNumber(a.count ?? 0)}</span>
            <ChevronLeft className="size-4 shrink-0 text-subtle-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default function AdminHome() {
  const { data, error, mutate } = useSWR<AdminDash>("/api/admin/dashboard", fetcher, { refreshInterval: 30_000 })
  const { data: ov } = useSWR<AdminOverview>("/api/admin/overview", fetcher, { refreshInterval: 60_000 })
  // ADMIN only: for support staff this 403s and the row simply stays out.
  const { data: recovery, error: recoveryError } = useSWR<RecoveryResponse>("/api/admin/payments?view=recovery", fetcher, { refreshInterval: 120_000, shouldRetryOnError: false })

  if (error)
    return (
      <Page>
        <PageHeader title="نظرة عامة" />
        <ErrorState message="معرفناش نحمّل لوحة الإدارة." onRetry={() => mutate()} />
      </Page>
    )
  const k = data?.kpis
  const p = ov?.prospecting
  const ready = !!data && !!ov && (!!recovery || !!recoveryError)

  const todos: Todo[] = [
    { label: "طلبات ما اتدفعتش", hint: "اختاروا باقة ووقفوا قبل التحويل", count: recovery?.items.length, href: "/admin/payments?view=recovery", hue: "blue", icon: <Hourglass /> },
    { label: "مستنيين رد العميل", hint: "طلبت منهم معلومة عن التحويل", count: data?.paymentQueue.needsInfo, href: "/admin/payments?status=NEEDS_INFO", hue: "amber", icon: <HelpCircle /> },
    { label: "رسايل تواصل مفتوحة", hint: "دعم وطلبات إزالة بيانات", count: ov?.openContacts, href: "/admin/privacy", hue: "blue", icon: <Mail /> },
    { label: "حملات وقفت آخر 7 أيام", hint: "راجع السبب والرصيد اللي رجع", count: ov?.failedJobs7d, href: "/admin/jobs", hue: "coral", icon: <AlertTriangle /> },
    { label: "أنشطة ممكن تكون مكررة", hint: "ادمجها أو سيبها منفصلة", count: ov?.mergeCandidates, href: "/admin/data", hue: "slate", icon: <GitMerge /> },
  ]
  const open = todos.filter((t) => (t.count ?? 0) > 0)

  const kpis: KpiItem[] = k
    ? [
        { label: "إيراد الشهر", value: formatEgp(k.revenueMonthMinor), hue: "emerald", trend: chip(k.revenueTrendMinor, formatEgp), hint: "عن الشهر اللي فات" },
        { label: "المستخدمين", value: formatNumber(k.users), hue: "blue", trend: chip(k.usersTrend, formatNumber), hint: "جداد الأسبوع ده", href: "/admin/users" },
        { label: "عملاء اتسلّموا", value: formatNumber(k.delivered7d), hue: "blue", trend: chip(k.deliveredTrend, formatNumber), hint: "آخر 7 أيام", href: "/admin/jobs" },
        { label: "تكلفة العميل", value: p?.costPerDeliveredLeadEgp != null ? egpFloat(p.costPerDeliveredLeadEgp) : "—", hue: "slate", hint: p?.costPerDeliveredLeadEgp != null ? "الشهر ده" : "لسه مفيش تسليم الشهر ده", href: "/admin/provider-costs" },
      ]
    : []

  return (
    <Page>
      <PageHeader title="نظرة عامة" description="اللي محتاج قرارك الأول، وبعده الأرقام." />

      {data ? <PaymentsHero q={data.paymentQueue} /> : <SkeletonBlock className="h-28" />}

      {!ready ? (
        <SkeletonBlock className="h-40" />
      ) : open.length ? (
        <Panel title="محتاج متابعة" padded={false} bodyClassName="overflow-hidden rounded-b-xl">
          <TodoList items={open} />
        </Panel>
      ) : (
        <p className="text-sm text-muted-foreground">مفيش حاجة تانية محتاجة متابعة دلوقتي.</p>
      )}

      {k ? <KpiStrip items={kpis} className="max-sm:gap-3" /> : <SkeletonBlock className="h-32" />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <Panel title="آخر طلبات الدفع" actions={<PanelLink href="/admin/payments?status=APPROVED">السجل كله</PanelLink>}>
            {!data ? (
              <SkeletonBlock className="h-64" />
            ) : data.orders.length === 0 ? (
              <EmptyState title="مفيش طلبات دفع لسه" description="أول ما عميل يحوّل ويرفع الصورة، طلبه هيظهر هنا." icon={<CreditCard />} />
            ) : (
              <RecordTable
                caption="آخر طلبات الدفع"
                rows={data.orders}
                rowKey={(o) => o.id}
                columns={[
                  {
                    head: "الطلب",
                    card: "title",
                    cell: (o) => (
                      <>
                        <div className="max-w-[13rem] truncate">{o.user?.name || o.user?.email || "—"}</div>
                        <RowLink href={orderHref(o.id)} ltr>{o.reference}</RowLink>
                      </>
                    ),
                  },
                  { head: "المبلغ", end: true, cell: (o) => <span className="num whitespace-nowrap font-semibold">{formatEgp(o.amountMinor)}</span> },
                  {
                    head: "الحالة",
                    card: "aside",
                    cell: (o) => (
                      <span className="flex flex-col items-end gap-1.5 md:flex-row md:items-center">
                        <StatusPill {...adminOrderStatus(o.status)} />
                        {o.flags.length ? <StatusPill label={counted(o.flags.length, "تنبيه", "تنبيهين", "تنبيهات", "تنبيه")} tone="danger" /> : null}
                      </span>
                    ),
                  },
                  { head: "آخر تحديث", card: "hide", cell: (o) => <span className="whitespace-nowrap text-meta text-muted-foreground">{formatDate(o.updatedAt)}</span> },
                ]}
              />
            )}
          </Panel>

          {/* One bar says nothing: the chart waits for a second month of revenue. */}
          {data && hasEnoughMonths(data.series) ? (
            <Panel title="الإيراد كل شهر" description="من التحويلات اللي اتقبلت بس. اقف على أي شهر تشوف رقمه.">
              <BarChart caption="الإيراد كل شهر" height={160} data={data.series.map((s) => ({ label: monthLabel(s.month), value: s.value }))} format={formatEgp} />
            </Panel>
          ) : null}

          {p ? (
            <Panel title="اقتصاد الشهر" actions={<PanelLink href="/admin/provider-costs">التفاصيل</PanelLink>}>
              <DetailList
                cols={3}
                items={[
                  ["رصيد عملاء اتباع", <span key="1" className="num">{formatNumber(p.creditsSold)}</span>],
                  ["رصيد عملاء اتصرف", <span key="2" className="num">{formatNumber(p.creditsConsumed)}</span>],
                  ["تحليلات اتعملت", <span key="3" className="num">{formatNumber(p.insights)}</span>],
                  ["تكلفة المصادر", egpFloat(p.scrapingCostEgp)],
                  ["تكلفة الذكاء الاصطناعي", egpFloat(p.aiCostEgp)],
                  ["متوسط تكلفة الحملة", p.avgCostPerCampaignEgp != null ? egpFloat(p.avgCostPerCampaignEgp) : "—"],
                ]}
              />
            </Panel>
          ) : null}
        </div>

        <div className="min-w-0 space-y-5">
          <Panel title="آخر النشاط" actions={<PanelLink href="/admin/audit">السجل</PanelLink>}>
            {!data ? (
              <SkeletonBlock className="h-64" />
            ) : (
              <ActivityFeed
                items={foldAudit(data.audit).map((a) => ({
                  id: a.id,
                  tag: { label: auditEntityLabel(a.entity), hue: FEED_HUE[auditTone(a.action)] },
                  href: a.count === 1 ? (auditHref(a.entity, a.entityId) ?? undefined) : undefined,
                  title: (
                    <>
                      <strong>{a.byUser?.name || a.byUser?.email || "النظام"}</strong> {auditActionLabel(a.action)}
                      {a.count > 1 ? <span className="num text-muted-foreground"> ({formatNumber(a.count)} مرات)</span> : null}
                    </>
                  ),
                  time: formatDate(a.createdAt),
                }))}
                empty={<EmptyState title="مفيش نشاط لسه" icon={<Activity />} />}
              />
            )}
          </Panel>

          <Panel title="حالة النظام" actions={<PanelLink href="/admin/jobs">الحملات</PanelLink>}>
            {k && data ? (
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">تشغيل الحملات</dt>
                  <dd>
                    <StatusPill label={data.queue.ok === false ? "فيه مشكلة" : "شغال"} tone={data.queue.ok === false ? "danger" : "success"} dot />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">حملات شغالة دلوقتي</dt>
                  <dd className="num font-semibold text-foreground">{formatNumber(k.activeJobs)}</dd>
                </div>
              </dl>
            ) : (
              <SkeletonBlock className="h-20" />
            )}
          </Panel>
        </div>
      </div>
    </Page>
  )
}
