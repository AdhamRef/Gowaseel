"use client"

import Link from "next/link"
import useSWR from "swr"
import type { ReactNode } from "react"
import { Activity, AlertTriangle, CheckCircle2, ChevronLeft, CircleDollarSign, CreditCard, GitMerge, HelpCircle, Home, Mail, Users } from "lucide-react"
import { ActivityFeed, DataTable, EmptyState, ErrorState, HueDot, KpiStrip, Page, PageHeader, Panel, PanelLink, SkeletonBlock, StatusPill, focusRing, type Hue } from "@/components/kit"
import { BarChart } from "@/components/kit/chart"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber, ORDER_STATUS } from "@/lib/client/format"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

type Trend = { value: number; direction: "up" | "down" | "flat" }
interface AdminDash {
  kpis: {
    revenueMonthMinor: number
    revenueTrendMinor: Trend
    users: number
    usersTrend: Trend
    delivered7d: number
    deliveredTrend: Trend
    pendingPayments: number
    needsInfoPayments: number
    activeJobs: number
    failedJobs7d: number
  }
  series: { month: string; value: number; orders: number }[]
  queue: { driver: string; ok: boolean }
  orders: { id: string; reference: string; kind: string; amountMinor: number; status: string; flags: string[]; updatedAt: string; user: { name: string | null; email: string } | null }[]
  audit: { id: string; action: string; entity: string; createdAt: string; byUser: { name: string | null; email: string } | null }[]
}

/** Same key the app shell polls for nav badges — SWR dedupes the request. */
interface AdminOverview {
  pendingPayments: number
  needsInfoPayments: number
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

const ACTION_AR: Record<string, string> = {
  PAYMENT_APPROVED: "وافق على طلب دفع",
  PAYMENT_REJECTED: "رفض طلب دفع",
  PAYMENT_NEEDS_INFO: "طلب معلومات إضافية",
  PROOF_SUBMITTED: "رفع إثبات تحويل",
  ORDER_CREATED: "عمل طلب دفع",
  USER_REGISTERED: "حساب جديد",
  PROVIDER_UPDATED: "عدّل إعدادات مصدر",
  POLICY_UPDATED: "غيّر سياسة التوجيه",
  CONFIG_UPDATED: "عدّل الإعدادات",
  EXPORT_CREATED: "صدّر ملف",
  CREDITS_ADJUSTED: "عدّل رصيد مستخدم",
  SUPPRESSION_ADDED: "أضاف طلب إزالة",
}

export default function AdminHome() {
  const { data, error, isLoading, mutate } = useSWR<AdminDash>("/api/admin/dashboard", fetcher, { refreshInterval: 30_000 })
  const { data: ov } = useSWR<AdminOverview>("/api/admin/overview", fetcher, { refreshInterval: 60_000 })
  if (error) return <Page><ErrorState message="معرفناش نحمّل لوحة الإدارة." onRetry={() => mutate()} /></Page>
  const k = data?.kpis

  const attention: Array<{ label: string; hint: string; count: number | undefined; href: string; hue: Hue; icon: ReactNode }> = [
    { label: "مدفوعات مستنية المراجعة", hint: "اتأكد من وصول التحويل في المحفظة قبل الموافقة", count: ov?.pendingPayments ?? k?.pendingPayments, href: "/admin/payments?status=PENDING_REVIEW", hue: "violet", icon: <CreditCard /> },
    { label: "مستني معلومات من العميل", hint: "طلبات دفع رجعت للعميل", count: ov?.needsInfoPayments ?? k?.needsInfoPayments, href: "/admin/payments?status=NEEDS_INFO", hue: "amber", icon: <HelpCircle /> },
    { label: "عمليات بحث فشلت (7 أيام)", hint: "راجع السبب والكريدت اللي رجع", count: ov?.failedJobs7d ?? k?.failedJobs7d, href: "/admin/jobs", hue: "coral", icon: <AlertTriangle /> },
    { label: "رسايل تواصل مفتوحة", hint: "طلبات دعم وإزالة بيانات", count: ov?.openContacts, href: "/admin/privacy", hue: "blue", icon: <Mail /> },
    { label: "سجلات محتملة التكرار", hint: "مرشحين للدمج في جودة البيانات", count: ov?.mergeCandidates, href: "/admin/data", hue: "plum", icon: <GitMerge /> },
  ]
  const openItems = attention.reduce((sum, a) => sum + (a.count ?? 0), 0)

  return (
    <Page>
      <PageHeader
        eyebrow="لوحة الإدارة"
        title="نظرة عامة"
        icon={<Home />}
        hue="slate"
        description={
          openItems > 0
            ? `فيه ${formatNumber(openItems)} حاجة مستنية قرارك — ابدأ بالمدفوعات.`
            : "الإيرادات والمستخدمين وحالة النظام — ومفيش حاجة مستنياك دلوقتي."
        }
        actions={
          <Button asChild>
            <Link href="/admin/payments?status=PENDING_REVIEW">
              <CreditCard aria-hidden /> راجع المدفوعات
              {openItems > 0 && (ov?.pendingPayments ?? k?.pendingPayments) ? <span className="rounded-full bg-white/20 px-1.5 text-[0.6875rem] tabular-nums">{formatNumber(ov?.pendingPayments ?? k?.pendingPayments ?? 0)}</span> : null}
            </Link>
          </Button>
        }
      />

      {isLoading || !k ? (
        <SkeletonBlock className="h-[6.5rem]" />
      ) : (
        <KpiStrip
          className="card-sheen"
          items={[
            { label: "إيراد الشهر", value: formatEgp(k.revenueMonthMinor), hue: "coral", icon: <CircleDollarSign />, trend: chip(k.revenueTrendMinor, (n) => formatEgp(n)), hint: "طلبات اتوافق عليها", href: "/admin/provider-costs" },
            { label: "المستخدمين", value: formatNumber(k.users), hue: "blue", icon: <Users />, trend: chip(k.usersTrend, formatNumber), hint: "جديد آخر 7 أيام مقارنة بالأسبوع اللي قبله", href: "/admin/users" },
            { label: "نتايج اتسلمت (7 أيام)", value: formatNumber(k.delivered7d), hue: "emerald", icon: <CheckCircle2 />, trend: chip(k.deliveredTrend, formatNumber), href: "/admin/jobs" },
            { label: "مدفوعات مستنية", value: formatNumber(k.pendingPayments), hue: "violet", icon: <CreditCard />, hint: k.needsInfoPayments ? `${formatNumber(k.needsInfoPayments)} مستني معلومات من العميل` : "راجعها من قائمة المراجعة", href: "/admin/payments" },
          ]}
        />
      )}

      {ov?.prospecting ? (
        <KpiStrip
          items={[
            { label: "كريدت اتباع / اتصرف (الشهر)", value: `${formatNumber(ov.prospecting.creditsSold)} / ${formatNumber(ov.prospecting.creditsConsumed)}`, hue: "amber", icon: <CircleDollarSign />, hint: `تحليلات: ${formatNumber(ov.prospecting.aiInsightsSold)} اتباع / ${formatNumber(ov.prospecting.aiInsightsConsumed)} اتصرف` },
            { label: "تحليلات الذكاء الاصطناعي (الشهر)", value: formatNumber(ov.prospecting.insights), hue: "violet", icon: <CheckCircle2 />, hint: `${formatNumber(ov.prospecting.aiCampaigns)} حملة AI من ${formatNumber(ov.prospecting.campaigns)}`, href: "/admin/ai" },
            { label: "تكلفة البيانات + AI (الشهر)", value: egpFloat(ov.prospecting.scrapingCostEgp + ov.prospecting.aiCostEgp), hue: "coral", icon: <AlertTriangle />, hint: `مصادر ${egpFloat(ov.prospecting.scrapingCostEgp)} · AI ${egpFloat(ov.prospecting.aiCostEgp)}`, href: "/admin/provider-costs" },
            { label: "تكلفة الشركة المسلّمة", value: ov.prospecting.costPerDeliveredLeadEgp != null ? egpFloat(ov.prospecting.costPerDeliveredLeadEgp) : "—", hue: "emerald", icon: <Users />, hint: ov.prospecting.avgCostPerCampaignEgp != null ? `متوسط الحملة ${egpFloat(ov.prospecting.avgCostPerCampaignEgp)}` : `${formatNumber(ov.prospecting.delivered)} شركة اتسلمت` },
          ]}
        />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <Panel title="آخر طلبات الدفع" actions={<PanelLink href="/admin/payments">كل الطلبات</PanelLink>}>
            {isLoading || !data ? (
              <SkeletonBlock className="h-64" />
            ) : data.orders.length === 0 ? (
              <EmptyState title="مفيش طلبات دفع لسه" description="أول ما عميل يعمل طلب شحن هيظهر هنا." icon={<CreditCard />} />
            ) : (
              <DataTable className="-mb-4" caption="آخر طلبات الدفع" head={["المرجع", "العميل", "النوع", "المبلغ", "الحالة"]}>
                {data.orders.map((o) => {
                  const st = ORDER_STATUS[o.status] ?? { label: o.status, tone: "neutral" as const }
                  return (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/admin/payments/${o.id}`} className="font-mono text-[0.8125rem] font-medium text-link hover:underline" dir="ltr">
                          {o.reference}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(o.updatedAt)}</p>
                      </td>
                      <td className="max-w-[11.25rem] truncate text-foreground">{o.user?.name || o.user?.email || "—"}</td>
                      <td className="text-muted-foreground">{o.kind === "COURSE" ? "الكورس" : "باقة كريدت"}</td>
                      <td className="font-medium tabular-nums text-foreground">{formatEgp(o.amountMinor)}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusPill label={st.label} tone={st.tone} />
                          {o.flags.length ? <StatusPill label={`${o.flags.length} تنبيه`} tone="danger" /> : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </DataTable>
            )}
          </Panel>

          <Panel title="الإيرادات الشهرية" description="من طلبات فودافون كاش اللي اتوافق عليها">
            {isLoading || !data ? (
              <SkeletonBlock className="h-[12.5rem]" />
            ) : (
              <>
                <p className="mb-1 text-2xl font-semibold leading-none tracking-tight text-foreground tabular-nums">{formatEgp(data.kpis.revenueMonthMinor)}</p>
                <BarChart caption="الإيرادات الشهرية" height={160} data={data.series.map((s) => ({ label: monthLabel(s.month), value: s.value }))} format={(n) => formatEgp(n)} />
              </>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel
            title="محتاج انتباهك"
            description={openItems > 0 ? `${formatNumber(openItems)} عنصر مفتوح` : "مفيش حاجة مستنياك دلوقتي"}
            padded={false}
            className="card-sheen border-gradient border-transparent"
          >
            <ul className="divide-y divide-border">
              {attention.map((a) => {
                const has = (a.count ?? 0) > 0
                return (
                  <li key={a.label}>
                    <Link href={a.href} className={cn("flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted", focusRing)}>
                      <HueDot hue={has ? a.hue : "slate"} icon={a.icon} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-[0.8125rem] font-medium", has ? "text-foreground" : "text-muted-foreground")}>{a.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{a.hint}</span>
                      </span>
                      {a.count === undefined ? (
                        <SkeletonBlock className="h-5 w-7" />
                      ) : (
                        <StatusPill label={<span className="tabular-nums">{formatNumber(a.count)}</span>} tone={has ? "info" : "neutral"} className="min-w-7 justify-center" />
                      )}
                      <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Panel>

          <Panel title="حالة النظام" actions={<PanelLink href="/admin/jobs">تابع عمليات البحث</PanelLink>}>
            {k && data ? (
              <dl className="space-y-2.5 text-[0.8125rem]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">الطابور</dt>
                  <dd className="flex items-center gap-2">
                    <span dir="ltr" className="font-mono text-xs text-muted-foreground">{data.queue.driver === "bullmq" ? "Redis/BullMQ" : "MongoDB polling"}</span>
                    <StatusPill label={data.queue.ok === false ? "فيه مشكلة" : "شغال"} tone={data.queue.ok === false ? "danger" : "success"} dot />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">بحث شغال دلوقتي</dt>
                  <dd className="font-medium tabular-nums text-foreground">{formatNumber(k.activeJobs)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">فشل آخر 7 أيام</dt>
                  <dd className={cn("font-medium tabular-nums", k.failedJobs7d ? "text-rose-400" : "text-foreground")}>{formatNumber(k.failedJobs7d)}</dd>
                </div>
              </dl>
            ) : (
              <SkeletonBlock className="h-20" />
            )}
          </Panel>

          <Panel title="آخر النشاط" actions={<PanelLink href="/admin/audit">سجل التدقيق</PanelLink>}>
            {isLoading || !data ? (
              <SkeletonBlock className="h-64" />
            ) : (
              <ActivityFeed
                items={data.audit.map((a) => ({
                  id: a.id,
                  tag: a.action.startsWith("PAYMENT_APPROVED") ? { label: "موافقة", hue: "emerald" } : a.action.includes("REJECT") ? { label: "رفض", hue: "amber" } : a.action.includes("NEEDS_INFO") ? { label: "معلومات", hue: "amber" } : { label: a.entity, hue: "navy" },
                  title: (
                    <>
                      <strong>{a.byUser?.name || a.byUser?.email || "النظام"}</strong> {ACTION_AR[a.action] ?? a.action}
                    </>
                  ),
                  time: formatDate(a.createdAt),
                }))}
                empty={<EmptyState title="مفيش نشاط لسه" icon={<Activity />} />}
              />
            )}
          </Panel>
        </div>
      </div>
    </Page>
  )
}
