"use client"

import type { ReactNode } from "react"

import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { Activity, CheckCircle2, Coins, Layers, ListOrdered, Receipt, RotateCw, XCircle } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { ERROR_CODE_AR, JOB_STATUS, formatDate, formatNumber } from "@/lib/client/format"
import { Button } from "@/components/ui/button"
import { Callout, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/kit"
import { StageStrip } from "@/components/admin-app/admin-stage"
import { DataTable } from "@/components/admin-app/auto-table"
import { RailDetails } from "@/components/admin-app/shared"
import { EstimateTag, egp, errMsg, useRiskConfirm } from "./shared"
import { filtersLabel, type JobFilters } from "./jobs-console"
import { JobQualityPanel } from "./quality-report"

const BACK = { href: "/admin/jobs", label: "الحملات" }

interface SnapshotChainItem {
  key: string
  adapterKey: string
  name: string
  isDemo: boolean
  configVersion: number
  permittedUses: string[]
  maxRecordsPerRequest: number
  dailySpendCapEgp: number
  monthlySpendCapEgp: number
  maxSpendPerJobEgp: number
  currency: string
  fxRateToEgp: number
}
interface Snapshot {
  policy?: { key: string; version: number; mode: string; useCacheFirst: boolean; targetGrossMarginPct: number }
  chain?: SnapshotChainItem[]
  isDemo?: boolean
  demoChargesCredits?: boolean
  createdAt?: string
}
interface Job {
  id: string
  userId: string
  intent: string
  mode: string
  filters: JobFilters | null
  status: string
  progress: number
  requestedCount: number
  estimatedCost: number
  reservedCredits: number
  actualCharged: number
  releasedCredits: number
  fulfilledCount: number
  rawCount: number
  duplicateCount: number
  rejectedCount: number
  cacheHits: number
  errorCode: string | null
  errorMessage: string | null
  attempts: number
  cancelRequested: boolean
  isDemo: boolean
  providerSnapshot: Snapshot | null
  costEstimateEgp: number
  costActualEgp: number
  queuedAt: string
  startedAt: string | null
  finishedAt: string | null
  createdAt: string
}
interface JobEvent {
  id: string
  type: string
  message: string
  data: unknown
  createdAt: string
}
interface CostEvent {
  id: string
  providerKey: string
  kind: string
  requestCount: number
  rawCount: number
  uniqueQualifiedCount: number
  duplicateCount: number
  unusableCount: number
  errorCount: number
  cacheHits: number
  retries: number
  costVendor: number
  currency: string
  fxRateToEgp: number
  costEgp: number
  latencyMs: number | null
  configVersion: number | null
  createdAt: string
}

const COST_KIND: Record<string, string> = { USAGE: "استهلاك", INVOICE: "فاتورة", BENCHMARK: "اختبار" }

export function JobDetail({ id }: { id: string }) {
  const { data, error, isLoading, mutate } = useSWR<{ job: Job; events: JobEvent[]; costs: CostEvent[] }>(`/api/admin/jobs/${encodeURIComponent(id)}`, fetcher, {
    refreshInterval: (d) => (d && (d.job.status === "QUEUED" || d.job.status === "RUNNING") ? 5000 : 0),
  })
  const { ask, dialog } = useRiskConfirm()

  if (error)
    return (
      <Page>
        <PageHeader title="تفاصيل الحملة" back={BACK} />
        <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
      </Page>
    )
  if (isLoading || !data)
    return (
      <Page>
        <PageHeader title="تفاصيل الحملة" back={BACK} />
        <LoadingRows rows={6} />
      </Page>
    )
  const { job, events, costs } = data
  const st = JOB_STATUS[job.status] ?? { label: "حالة تانية", tone: "neutral" as const }
  const snap = job.providerSnapshot ?? {}
  const cancellable = job.status === "QUEUED" || job.status === "RUNNING"

  const cancel = async () => {
    const reason = await ask({
      title: "تلغي الحملة دي؟",
      description: job.status === "QUEUED" ? "الحملة هتتلغي فورًا والرصيد المحجوز هيرجع للعميل." : "الحملة هتقف عند الدفعة الجاية، والعميل هيتخصم بس على النتائج اللي اتسلمت والباقي يرجع.",
      risks: [],
      danger: true,
      confirmLabel: "ألغِ الحملة",
    })
    if (!reason) return
    try {
      await api(`/api/admin/jobs/${encodeURIComponent(job.id)}`, { method: "POST", body: { reason } })
      toast.success(job.status === "QUEUED" ? "الحملة اتلغت" : "طلب الإلغاء اتبعت. الحملة هتقف عند الدفعة الجاية")
      mutate()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  const rows: [string, ReactNode][] = [
    ["كود الحملة", <span key="id" dir="ltr" className="num text-xs">{job.id}</span>],
    ["صاحب الحملة", <Link key="u" href={`/admin/users/${job.userId}`} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline md:min-h-0">افتح حسابه</Link>],
    ["الحملة", filtersLabel(job.filters)],
    ["شروط", `${job.filters?.requirePhone ? "تليفون مطلوب" : ""} ${job.filters?.requireWebsite ? "موقع مطلوب" : ""}`.trim() || "—"],
    ["اتلاقى من المصدر", formatNumber(job.rawCount)],
    ["اتشال لأنه مكرر", formatNumber(job.duplicateCount)],
    ["اترفض", formatNumber(job.rejectedCount)],
    ["جه من المحفوظ عندنا", formatNumber(job.cacheHits)],
    ["رصيد متوقع", formatNumber(job.estimatedCost)],
    ["رصيد محجوز", formatNumber(job.reservedCredits)],
    ["رصيد اتخصم", formatNumber(job.actualCharged)],
    ["رصيد رجع", formatNumber(job.releasedCredits)],
    ["تكلفة متوقعة", egp(job.costEstimateEgp)],
    ["تكلفة فعلية", egp(job.costActualEgp)],
    ["محاولات", String(job.attempts)],
    ["طلب إلغاء", job.cancelRequested ? "أيوه" : "لا"],
    ["الخطأ", job.errorCode ? `${ERROR_CODE_AR[job.errorCode] ?? job.errorCode}${job.errorMessage ? ` — ${job.errorMessage}` : ""}` : "—"],
    ["في الطابور", formatDate(job.queuedAt)],
    ["بدأ", formatDate(job.startedAt)],
    ["انتهى", formatDate(job.finishedAt)],
  ]

  return (
    <Page>
      {dialog}
      <PageHeader
        back={BACK}
        title={
          <span className="inline-flex flex-wrap items-center gap-2.5">
            <span>{filtersLabel(job.filters)}</span>
            <StatusPill label={st.label} tone={st.tone} />
          </span>
        }
        description={
          <span dir="ltr" className="num text-xs">
            {job.id}
          </span>
        }
        actions={
          cancellable ? (
            <Button variant="outline" className="text-destructive-ink hover:text-destructive-ink" onClick={cancel} disabled={job.cancelRequested}>
              <XCircle aria-hidden /> {job.cancelRequested ? "طلب الإلغاء اتبعت" : "ألغِ الحملة"}
            </Button>
          ) : null
        }
      />
      {job.isDemo ? (
        <Callout tone="demo" title="وضع تجريبي">
          النتائج دي وهمية للتجربة، ومش بتخصم من رصيد العميل.
        </Callout>
      ) : null}

      <StageStrip
        items={[
          { label: "عملاء اتسلّموا", value: `${formatNumber(job.fulfilledCount)} من ${formatNumber(job.requestedCount)}`, hue: "emerald", icon: <CheckCircle2 />, hint: `${formatNumber(job.rawCount)} من المصدر · ${formatNumber(job.duplicateCount)} مكرر` },
          { label: "الرصيد المخصوم", value: formatNumber(job.actualCharged), hue: "amber", icon: <Coins />, hint: `محجوز ${formatNumber(job.reservedCredits)} · راجع ${formatNumber(job.releasedCredits)}` },
          { label: "كلفتنا", value: egp(job.costActualEgp), hue: "coral", icon: <Receipt />, hint: `التقدير ${egp(job.costEstimateEgp)}` },
          { label: "المحاولات", value: formatNumber(job.attempts), hue: "slate", icon: <RotateCw />, hint: `${formatNumber(job.cacheHits)} من المحفوظ عندنا` },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <JobQualityPanel jobId={job.id} />
          <Panel title="المصادر وقت التشغيل" description="الإعدادات اللي الحملة اشتغلت بيها. تعديل المصادر بعد كده مش بيأثر عليها." padded={false}>
            {snap.policy ? (
              <p className="border-b border-border bg-muted px-5 py-2 text-xs text-muted-foreground">
                السياسة: نسخة {snap.policy.version} · المحفوظ عندنا الأول: {snap.policy.useCacheFirst ? "أيوه" : "لا"} · الهامش المستهدف {snap.policy.targetGrossMarginPct}%
                {snap.createdAt ? ` · اتعملت ${formatDate(snap.createdAt)}` : ""}
                {snap.isDemo ? " · تجريبي" : ""}
              </p>
            ) : null}
            {!snap.chain?.length ? (
              <EmptyState icon={<Layers />} title="مفيش سلسلة مصادر متسجلة" />
            ) : (
              <ol className="divide-y divide-border">
                {snap.chain.map((c, i) => (
                  <li key={`${c.key}-${i}`} className="flex gap-3 px-5 py-3 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-xs font-semibold text-muted-foreground shadow-xs num">{i + 1}</span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                        {c.name}
                        <span dir="ltr" className="num text-xs font-normal text-muted-foreground">
                          {c.key} · v{c.configVersion}
                        </span>
                        {c.isDemo ? <StatusPill label="تجريبي" tone="warning" /> : null}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                        سقوف: يومي {egp(c.dailySpendCapEgp)} · شهري {egp(c.monthlySpendCapEgp)} · لكل حملة {egp(c.maxSpendPerJobEgp)} · {c.maxRecordsPerRequest} سجل/طلب · {c.currency} × {c.fxRateToEgp} · استخدامات: {c.permittedUses?.join("، ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title={<span className="flex items-center gap-2">أحداث التكلفة <EstimateTag /></span>} description="المبلغ اللي المورد بلّغ بيه، أو تقدير لو ما بلّغش." padded={costs.length > 0}>
            {costs.length === 0 ? (
              <EmptyState icon={<Receipt />} title="مفيش تكلفة متسجلة" />
            ) : (
              <DataTable
                className="[&_table]:min-w-[51.25rem]"
                caption="أحداث التكلفة"
                head={["الوقت", "المصدر", "النوع", <span key="r" className="block text-end">طلبات</span>, <span key="q" className="block text-end">من المصدر / مقبول / مكرر / غير صالح</span>, <span key="c" className="block text-end">محفوظ / أخطاء / إعادة</span>, <span key="e" className="block text-end">التكلفة</span>, <span key="l" className="block text-end">وقت الرد</span>]}
              >
                {costs.map((c) => (
                  <tr key={c.id}>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(c.createdAt)}</td>
                    <td className="num text-xs">
                      <span dir="ltr">
                        {c.providerKey}
                        {c.configVersion ? ` v${c.configVersion}` : ""}
                      </span>
                    </td>
                    <td>{COST_KIND[c.kind] ?? "نوع تاني"}</td>
                    <td className="text-end num">{c.requestCount}</td>
                    <td className="text-end text-xs num">
                      {c.rawCount} / {c.uniqueQualifiedCount} / {c.duplicateCount} / {c.unusableCount}
                    </td>
                    <td className="text-end text-xs num">
                      {c.cacheHits} / {c.errorCount} / {c.retries}
                    </td>
                    <td className="text-end num">
                      {egp(c.costEgp)}
                      <p dir="ltr" className="text-xs text-muted-foreground">
                        {c.costVendor} {c.currency} × {c.fxRateToEgp}
                      </p>
                    </td>
                    <td className="text-end text-xs num">{c.latencyMs !== null ? `${c.latencyMs}ms` : "—"}</td>
                  </tr>
                ))}
              </DataTable>
            )}
          </Panel>

          <Panel title="الأحداث" padded={events.length > 0}>
            {events.length === 0 ? (
              <EmptyState icon={<Activity />} title="مفيش أحداث" />
            ) : (
              <ol className="relative space-y-3 border-s border-border ps-4">
                {events.map((e) => (
                  <li key={e.id} className="relative">
                    <span className="absolute -start-[1.2813rem] top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-border" aria-hidden />
                    <p className="text-sm text-foreground">
                      {e.message}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(e.createdAt)}</p>
                    {e.data ? (
                      <details className="mt-1 text-xs">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">البيانات</summary>
                        <pre dir="ltr" className="mt-1 overflow-x-auto rounded-md border border-border bg-canvas p-2 text-start num text-xs">
                          {JSON.stringify(e.data, null, 2)}
                        </pre>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <Panel title={<span className="flex items-center gap-2"><ListOrdered className="h-4 w-4 text-muted-foreground" aria-hidden /> بيانات الحملة</span>}>
          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">التقدم</span>
              <span className="font-medium num text-foreground">{job.progress}%</span>
            </div>
            <ProgressBar value={job.progress} label="التقدم" tone="navy" />
          </div>
          <RailDetails items={rows} />
        </Panel>
      </div>
    </Page>
  )
}
