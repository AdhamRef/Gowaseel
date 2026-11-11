"use client"

import type { ReactNode } from "react"

import useSWR from "swr"
import { toast } from "sonner"
import { Activity, CheckCircle2, Coins, Layers, ListOrdered, Receipt, RotateCw, Search, XCircle } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { ERROR_CODE_AR, JOB_STATUS, formatDate, formatNumber } from "@/lib/client/format"
import { Button } from "@/components/ui/button"
import { Callout, DataTable, EmptyState, ErrorState, KpiStrip, LoadingRows, Page, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/kit"
import { RailDetails } from "@/components/admin-app/shared"
import { EstimateTag, egp, errMsg, useRiskConfirm } from "./shared"
import { filtersLabel, type JobFilters } from "./jobs-console"
import { JobQualityPanel } from "./quality-report"

const BACK = { href: "/admin/jobs", label: "عمليات البحث" }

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

export function JobDetail({ id }: { id: string }) {
  const { data, error, isLoading, mutate } = useSWR<{ job: Job; events: JobEvent[]; costs: CostEvent[] }>(`/api/admin/jobs/${encodeURIComponent(id)}`, fetcher, {
    refreshInterval: (d) => (d && (d.job.status === "QUEUED" || d.job.status === "RUNNING") ? 5000 : 0),
  })
  const { ask, dialog } = useRiskConfirm()

  if (error)
    return (
      <Page>
        <PageHeader title="تفاصيل البحث" back={BACK} icon={<Search />} hue="blue" />
        <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
      </Page>
    )
  if (isLoading || !data)
    return (
      <Page>
        <PageHeader title="تفاصيل البحث" back={BACK} icon={<Search />} hue="blue" />
        <LoadingRows rows={6} />
      </Page>
    )
  const { job, events, costs } = data
  const st = JOB_STATUS[job.status] ?? { label: job.status, tone: "neutral" as const }
  const snap = job.providerSnapshot ?? {}
  const cancellable = job.status === "QUEUED" || job.status === "RUNNING"

  const cancel = async () => {
    const reason = await ask({
      title: "إلغاء البحث من الإدارة",
      description: job.status === "QUEUED" ? "البحث هيتلغي فورًا والكريدت المحجوز هيرجع للعميل." : "البحث هيقف عند الدفعة الجاية، والعميل هيتخصم بس على النتائج اللي اتسلمت والباقي يرجع.",
      risks: [],
      danger: true,
      confirmLabel: "ألغِ البحث",
    })
    if (!reason) return
    try {
      await api(`/api/admin/jobs/${encodeURIComponent(job.id)}`, { method: "POST", body: { reason } })
      toast.success(job.status === "QUEUED" ? "البحث اتلغى" : "طلب الإلغاء اتبعت — هيقف عند الدفعة الجاية")
      mutate()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  const rows: [string, ReactNode][] = [
    ["المعرّف", <span key="id" dir="ltr" className="font-mono text-xs">{job.id}</span>],
    ["المستخدم", <span key="u" dir="ltr" className="font-mono text-xs">{job.userId}</span>],
    ["النوع / الوضع", `${job.intent} / ${job.mode}`],
    ["البحث", filtersLabel(job.filters)],
    ["شروط", `${job.filters?.requirePhone ? "تليفون مطلوب" : ""} ${job.filters?.requireWebsite ? "موقع مطلوب" : ""}`.trim() || "—"],
    ["مطلوب / مسلّم", `${formatNumber(job.requestedCount)} / ${formatNumber(job.fulfilledCount)}`],
    ["خام / مكرر / مرفوض / كاش", `${job.rawCount} / ${job.duplicateCount} / ${job.rejectedCount} / ${job.cacheHits}`],
    ["كريدت: تقدير / محجوز / مخصوم / راجع", `${job.estimatedCost} / ${job.reservedCredits} / ${job.actualCharged} / ${job.releasedCredits}`],
    ["تكلفة المورد: تقدير / فعلي (USAGE)", `${egp(job.costEstimateEgp)} / ${egp(job.costActualEgp)}`],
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
        icon={<Search />}
        hue="blue"
        title={
          <span className="inline-flex flex-wrap items-center gap-2.5">
            <span>بحث: {filtersLabel(job.filters)}</span>
            <StatusPill label={st.label} tone={st.tone} />
          </span>
        }
        description={
          <span dir="ltr" className="font-mono text-xs">
            {job.id}
          </span>
        }
        actions={
          cancellable ? (
            <Button variant="outline" className="text-rose-700 hover:text-rose-800" onClick={cancel} disabled={job.cancelRequested}>
              <XCircle aria-hidden /> {job.cancelRequested ? "طلب الإلغاء اتبعت" : "ألغِ البحث (إدارة)"}
            </Button>
          ) : null
        }
      />
      {job.isDemo ? (
        <Callout tone="demo" title="وضع تجريبي">
          النتائج دي بيانات وهمية للتجربة فقط — مش شركات حقيقية، والأرقام مش للاتصال، ومش بتخصم من رصيدك المدفوع.
        </Callout>
      ) : null}

      <KpiStrip
        className="card-sheen"
        items={[
          { label: "النتائج المسلّمة", value: `${formatNumber(job.fulfilledCount)} / ${formatNumber(job.requestedCount)}`, hue: "emerald", icon: <CheckCircle2 />, hint: `${formatNumber(job.rawCount)} خام · ${formatNumber(job.duplicateCount)} مكرر` },
          { label: "الكريدت المخصوم", value: formatNumber(job.actualCharged), hue: "amber", icon: <Coins />, hint: `محجوز ${formatNumber(job.reservedCredits)} · راجع ${formatNumber(job.releasedCredits)}` },
          { label: "تكلفة المورد (فعلي)", value: egp(job.costActualEgp), hue: "coral", icon: <Receipt />, hint: `التقدير ${egp(job.costEstimateEgp)}` },
          { label: "المحاولات", value: formatNumber(job.attempts), hue: "slate", icon: <RotateCw />, hint: `${formatNumber(job.cacheHits)} من الكاش` },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <JobQualityPanel jobId={job.id} />
          <Panel title="نسخة المصادر الثابتة (snapshot)" description="الإعدادات اللي البحث ده اشتغل بيها وقت إنشائه — تعديلات المصادر بعد كده مش بتأثر عليه." padded={false}>
            {snap.policy ? (
              <p className="border-b border-border bg-[#F8FAFC] px-4 py-2 text-xs text-muted-foreground">
                السياسة: نسخة {snap.policy.version} · الوضع <span className="font-mono">{snap.policy.mode}</span> · الكاش الأول: {snap.policy.useCacheFirst ? "أيوه" : "لا"} · الهامش المستهدف {snap.policy.targetGrossMarginPct}%
                {snap.createdAt ? ` · اتعملت ${formatDate(snap.createdAt)}` : ""}
                {snap.isDemo ? " · تجريبي" : ""}
              </p>
            ) : null}
            {!snap.chain?.length ? (
              <EmptyState icon={<Layers />} title="مفيش سلسلة مصادر متسجلة" />
            ) : (
              <ol className="divide-y divide-border">
                {snap.chain.map((c, i) => (
                  <li key={`${c.key}-${i}`} className="flex gap-3 px-4 py-3 text-[0.8125rem]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-white text-[0.6875rem] font-semibold text-muted-foreground shadow-xs tabular-nums">{i + 1}</span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                        {c.name}
                        <span dir="ltr" className="font-mono text-xs font-normal text-muted-foreground">
                          {c.key} · v{c.configVersion}
                        </span>
                        {c.isDemo ? <StatusPill label="تجريبي" tone="warning" /> : null}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                        سقوف: يومي {egp(c.dailySpendCapEgp)} · شهري {egp(c.monthlySpendCapEgp)} · لكل بحث {egp(c.maxSpendPerJobEgp)} · {c.maxRecordsPerRequest} سجل/طلب · {c.currency} × {c.fxRateToEgp} · استخدامات: {c.permittedUses?.join("، ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title={<span className="flex items-center gap-2">أحداث التكلفة <EstimateTag /></span>} description="USAGE = تقدير بالمعادلة أو المبلغ المبلّغ من المورد." padded={costs.length > 0}>
            {costs.length === 0 ? (
              <EmptyState icon={<Receipt />} title="مفيش تكلفة متسجلة" />
            ) : (
              <DataTable
                className="-mb-4 [&_table]:min-w-[51.25rem]"
                caption="أحداث التكلفة"
                head={["الوقت", "المصدر", "النوع", <span key="r" className="block text-end">طلبات</span>, <span key="q" className="block text-end">خام / مؤهل / مكرر / غير صالح</span>, <span key="c" className="block text-end">كاش / أخطاء / retries</span>, <span key="e" className="block text-end">التكلفة</span>, <span key="l" className="block text-end">Latency</span>]}
              >
                {costs.map((c) => (
                  <tr key={c.id}>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(c.createdAt)}</td>
                    <td className="font-mono text-xs">
                      <span dir="ltr">
                        {c.providerKey}
                        {c.configVersion ? ` v${c.configVersion}` : ""}
                      </span>
                    </td>
                    <td className="font-mono text-xs">{c.kind}</td>
                    <td className="text-end tabular-nums">{c.requestCount}</td>
                    <td className="text-end text-xs tabular-nums">
                      {c.rawCount} / {c.uniqueQualifiedCount} / {c.duplicateCount} / {c.unusableCount}
                    </td>
                    <td className="text-end text-xs tabular-nums">
                      {c.cacheHits} / {c.errorCount} / {c.retries}
                    </td>
                    <td className="text-end tabular-nums">
                      {egp(c.costEgp)}
                      <p dir="ltr" className="text-xs text-muted-foreground">
                        {c.costVendor} {c.currency} × {c.fxRateToEgp}
                      </p>
                    </td>
                    <td className="text-end text-xs tabular-nums">{c.latencyMs !== null ? `${c.latencyMs}ms` : "—"}</td>
                  </tr>
                ))}
              </DataTable>
            )}
          </Panel>

          <Panel title="الأحداث" padded={events.length > 0}>
            {events.length === 0 ? (
              <EmptyState icon={<Activity />} title="مفيش أحداث" />
            ) : (
              <ol className="relative space-y-3 border-r border-border pr-4">
                {events.map((e) => (
                  <li key={e.id} className="relative">
                    <span className="absolute -right-[1.2813rem] top-1.5 h-2 w-2 rounded-full bg-[#A9B4C4] ring-2 ring-white" aria-hidden />
                    <p className="text-[0.8125rem] text-foreground">
                      <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                        {e.type}
                      </span>{" "}
                      — {e.message}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDate(e.createdAt)}</p>
                    {e.data ? (
                      <details className="mt-1 text-xs">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">البيانات</summary>
                        <pre dir="ltr" className="mt-1 overflow-x-auto rounded-md border border-border bg-[#F8FAFC] p-2 text-left font-mono text-[0.6875rem]">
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

        <Panel title={<span className="flex items-center gap-2"><ListOrdered className="h-4 w-4 text-muted-foreground" aria-hidden /> بيانات البحث</span>}>
          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">التقدم</span>
              <span className="font-medium tabular-nums text-foreground">{job.progress}%</span>
            </div>
            <ProgressBar value={job.progress} label="التقدم" tone="navy" />
          </div>
          <RailDetails items={rows} />
        </Panel>
      </div>
    </Page>
  )
}
