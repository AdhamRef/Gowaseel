"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { BookmarkPlus, Info, Loader2, RotateCw, Search, Sparkles, Table2, Unlock } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatNumber, JOB_STATUS } from "@/lib/client/format"
import { EmptyState, ErrorState, ProgressBar, StatusPill, Workspace } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { ConfirmDialog, describeFilters, errorMessage, useMe, type Paged, type ResultRow } from "@/components/dashboard-app/shared"
import { RecordSheet, ResultsTable } from "@/components/dashboard-app/results-table"
import { SaveToListDialog } from "@/components/dashboard-app/save-to-list-dialog"
import { ExportMenu } from "@/components/dashboard-app/export-buttons"
import { ACTIVE_STATUSES, JobDetailsSheet, RETRYABLE_STATUSES, aiActive, jobErrorText, type JobDetailResponse } from "@/components/dashboard-app/job-detail"
import { RelaxSuggestions } from "@/components/dashboard-app/relax-suggestions"
import { FilterChips, FilterMenu, GridLoading, GridPager, RowSearch, type Tri, type TriFilter } from "@/components/dashboard-app/table-chrome"
import { WorkspaceHeader, WorkspaceToolbar } from "@/components/dashboard-app/workspace"
import { CampaignStages } from "@/components/dashboard-app/next-step"
import { PreviewUpgrade, ResultsTips } from "@/components/dashboard-app/results-guidance"
import { ReviewRequest } from "@/components/dashboard-app/review-request"
import { campaignStage } from "@/server/dashboard/state"
import { DASHBOARD, EMPTY } from "@/content/copy"

interface ResultsResponse extends Paged<ResultRow> {
  jobId: string
  isDemo: boolean
  status: string
}

const PAGE_SIZE = 50

/**
 * A campaign's results: real stage progress while it fills (collect → de-dup
 * → AI → ready), then the companies with search, filters, selection → list,
 * export, a record panel per company, first-visit tips and — only for a
 * finished free preview — the offer to run the same campaign in full.
 */
export default function TablePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const me = useMe()
  const [page, setPage] = useState(1)
  const [hasPhone, setHasPhone] = useState<Tri>("any")
  const [hasWebsite, setHasWebsite] = useState<Tri>("any")
  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saveOpen, setSaveOpen] = useState(false)
  const [unlockTarget, setUnlockTarget] = useState<ResultRow | null>(null)
  const [unlocking, setUnlocking] = useState(false)
  const [openRow, setOpenRow] = useState<ResultRow | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [retryOpen, setRetryOpen] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const retryKey = useRef<string | null>(null)

  // debounce search text
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput.trim())
      setPage(1)
    }, 400)
    return () => clearTimeout(t)
  }, [qInput])

  const job = useSWR<JobDetailResponse>(`/api/search/jobs/${id}`, fetcher, {
    refreshInterval: (d) => (d && (ACTIVE_STATUSES.includes(d.job.status) || aiActive(d.job)) ? 2500 : 0),
  })
  const active = !!job.data && ACTIVE_STATUSES.includes(job.data.job.status)
  const aiRunning = aiActive(job.data?.job)

  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (hasPhone !== "any") qs.set("hasPhone", hasPhone)
  if (hasWebsite !== "any") qs.set("hasWebsite", hasWebsite)
  if (q) qs.set("q", q)
  const { data, error, mutate, isLoading } = useSWR<ResultsResponse>(`/api/search/jobs/${id}/results?${qs}`, fetcher, {
    keepPreviousData: true,
    refreshInterval: (d) => (active || aiRunning || (d && ACTIVE_STATUSES.includes(d.status)) ? 4000 : 0),
  })

  const filters: TriFilter[] = [
    { key: "phone", label: "التليفون", value: hasPhone, onChange: (v) => (setHasPhone(v), setPage(1)) },
    { key: "web", label: "الموقع", value: hasWebsite, onChange: (v) => (setHasWebsite(v), setPage(1)) },
  ]
  const filtered = !!q || hasPhone !== "any" || hasWebsite !== "any"

  // Collection / AI just finished: polling stops, so fetch the rows once more — otherwise the
  // last poll can predate the final insights and openers stay hidden until a reload.
  const busy = active || aiRunning
  const wasBusy = useRef(busy)
  useEffect(() => {
    if (wasBusy.current && !busy) void mutate()
    wasBusy.current = busy
  }, [busy, mutate])

  // New rows landed: refresh the progress header now instead of waiting for its own poll.
  const lastTotal = useRef<number | null>(null)
  const refreshJob = job.mutate
  useEffect(() => {
    if (!data || filtered) return
    if (lastTotal.current !== null && data.total !== lastTotal.current) void refreshJob()
    lastTotal.current = data.total
  }, [data, filtered, refreshJob])

  function toggle(rid: string) {
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(rid)) n.delete(rid)
      else n.add(rid)
      return n
    })
  }
  function toggleAll(checked: boolean) {
    setSelected((s) => {
      const n = new Set(s)
      for (const r of data?.items ?? []) {
        if (checked) n.add(r.resultId)
        else n.delete(r.resultId)
      }
      return n
    })
  }

  async function unlock() {
    if (!unlockTarget) return
    setUnlocking(true)
    try {
      const res = await api<{ result: { chargedCredits: number } }>(`/api/results/${unlockTarget.resultId}/unlock`, { method: "POST" })
      toast.success(res.result.chargedCredits > 0 ? `اتفتحت بيانات الشركة واتخصم ${formatNumber(res.result.chargedCredits)} كريدت` : "اتفتحت بيانات الشركة")
      setUnlockTarget(null)
      setOpenRow(null)
      mutate()
      me.mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUnlocking(false)
    }
  }

  async function cancel() {
    setCancelling(true)
    try {
      await api(`/api/search/jobs/${id}/cancel`, { method: "POST" })
      toast.success("طلب الإلغاء اتسجل")
      setCancelOpen(false)
      job.mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setCancelling(false)
    }
  }

  async function retry() {
    if (!retryKey.current) retryKey.current = newIdempotencyKey()
    setRetrying(true)
    try {
      const res = await api<{ job: { id: string } }>(`/api/search/jobs/${id}/retry`, { method: "POST", idempotencyKey: retryKey.current })
      toast.success("بدأت حملة جديدة للعدد الباقي")
      router.push(`/dashboard/results/${res.job.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setRetrying(false)
    }
  }

  const j = job.data?.job
  const d = describeFilters(j?.filters)
  const isAi = j?.productMode === "AI_PROSPECTING"
  const title = j ? j.campaignName || `${d.what} — ${d.where}` : "الحملة"
  const stage = j ? campaignStage({ status: j.status, ai: isAi, aiStatus: j.ai?.status ?? null }) : "done"
  const st = j ? JOB_STATUS[j.status] ?? { label: j.status, tone: "neutral" as const } : null
  // The visible table can be a poll ahead of the job row; never show fewer than it holds.
  const delivered = j ? Math.max(j.fulfilledCount, data && !filtered ? data.total : 0) : 0
  const pct = j ? Math.max(0, Math.min(100, Math.round(Math.max(j.progress, (delivered / Math.max(1, j.requestedCount)) * 100)))) : 0
  const errText = j && !active ? jobErrorText(j) : null
  const isDemo = !!data?.isDemo || !!j?.isDemo
  const previewCount = data?.items.filter((r) => r.visibility === "PREVIEW").length ?? 0

  const unlockButton = (r: ResultRow) =>
    r.visibility === "PREVIEW" ? (
      <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => setUnlockTarget(r)}>
        <Unlock className="!size-3" aria-hidden /> افتح
      </Button>
    ) : (
      <StatusPill label="مفتوح" tone="success" />
    )

  return (
    <Workspace className="h-[calc(100dvh-3rem)] min-h-0 lg:h-dvh">
      <WorkspaceHeader
        icon={<Table2 />}
        hue="blue"
        crumbs={[{ label: "الحملات", href: "/dashboard/jobs" }, { label: <span className="flex items-center gap-2">{title}{st ? <StatusPill label={st.label} tone={st.tone} dot /> : null}</span> }]}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDetailsOpen(true)}>
              <Info aria-hidden /> التفاصيل
            </Button>
            <ExportMenu endpoint={`/api/search/jobs/${id}/export`} disabled={!data || data.total === 0} />
            <Button size="sm" disabled={selected.size === 0} onClick={() => setSaveOpen(true)}>
              <BookmarkPlus aria-hidden /> حفظ في قائمة{selected.size ? ` (${formatNumber(selected.size)})` : ""}
            </Button>
          </>
        }
      />

      {/* Live progress */}
      {j && active ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-muted px-4 py-2.5 lg:px-5" aria-live="polite">
          <span className="flex items-center gap-2 text-[0.8125rem] text-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-hidden />
            {j.cancelRequested ? "جاري الإلغاء — هيتوقف بعد الدفعة الحالية" : stage === "queued" ? DASHBOARD.stages.QUEUED : DASHBOARD.stages.RUNNING} · اتسلم{" "}
            <strong className="font-semibold tabular-nums">{formatNumber(delivered)}</strong> من <span className="tabular-nums">{formatNumber(j.requestedCount)}</span> شركة
            {j.duplicateCount > 0 ? <span className="text-muted-foreground"> · {DASHBOARD.states.running.duplicates(formatNumber(j.duplicateCount))}</span> : null}
          </span>
          <CampaignStages stage={stage} ai={isAi} className="hidden xl:flex" />
          <div className="w-full max-w-xs flex-1">
            <ProgressBar value={pct} label="الشركات اللي اتسلمت من المطلوب" />
          </div>
          {!j.cancelRequested ? (
            <Button variant="ghost" size="sm" className="mr-auto" onClick={() => setCancelOpen(true)}>
              إلغاء
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* AI phase */}
      {j?.ai && !active && (aiRunning || j.ai.status === "FAILED" || j.ai.status === "PARTIAL") ? (
        <div
          className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5 text-[0.8125rem] lg:px-5 ${aiRunning ? "border-border bg-muted" : "border-amber-500/25 bg-amber-500/10 text-amber-100"}`}
          aria-live="polite"
        >
          {aiRunning ? (
            <>
              <span className="flex items-center gap-2 text-foreground">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-mint-ink" aria-hidden />
                {DASHBOARD.stages.AI} اتجهز <strong className="font-semibold tabular-nums">{formatNumber(j.ai.delivered)}</strong> من{" "}
                <span className="tabular-nums">{formatNumber(Math.min(j.ai.requested, delivered) || j.ai.requested)}</span>
              </span>
              <CampaignStages stage={stage} ai className="hidden xl:flex" />
              <div className="w-full max-w-xs flex-1">
                <ProgressBar value={Math.round((j.ai.delivered / Math.max(1, Math.min(j.ai.requested, delivered) || j.ai.requested)) * 100)} label="رسايل البداية اللي اتجهزت" />
              </div>
            </>
          ) : (
            <span>{j.ai.errorMessage ?? "بعض التحليلات متجهزتش — رصيدها رجعلك."} الشركات وبياناتها محفوظة في الحملة.</span>
          )}
        </div>
      ) : null}

      {/* Slim notices */}
      {isDemo ? (
        <p className="border-b border-orange-500/25 bg-orange-500/[0.07] px-4 py-2 text-xs leading-5 text-orange-100 lg:px-5">
          <strong className="font-semibold">وضع تجريبي:</strong> الشركات دي بيانات وهمية للتجربة فقط — مش حقيقية، والأرقام مش للاتصال، ومش بتخصم من رصيدك المدفوع.
        </p>
      ) : null}
      {/* Decision point: a finished free preview → the same campaign in full. */}
      {j && j.mode === "PREVIEW" && !active && !isDemo && delivered > 0 ? (
        <PreviewUpgrade job={j} />
      ) : previewCount > 0 ? (
        <p className="border-b border-border bg-cta/[0.06] px-4 py-2 text-xs leading-5 text-link-ink lg:px-5">في شركات معاينة: بيانات التواصل مخفية جزئيًا. افتح أي شركة بكريدت عشان تشوفها كاملة وتقدر تصدّرها.</p>
      ) : null}
      {j && !active && !aiRunning && data && data.total > 0 && !filtered ? <ResultsTips /> : null}
      {j && j.mode === "PAID" && !active && !isDemo && delivered > 0 ? <ReviewRequest /> : null}
      {errText ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2 text-xs leading-5 text-amber-100 lg:px-5">
          <span>{errText}</span>
          {j && RETRYABLE_STATUSES.includes(j.status) ? (
            <Button size="sm" variant="outline" className="h-7" onClick={() => setRetryOpen(true)}>
              <RotateCw aria-hidden /> كمّل العدد الباقي
            </Button>
          ) : null}
        </div>
      ) : null}
      {j && !active && j.relaxSuggestions?.length ? <RelaxSuggestions items={j.relaxSuggestions} /> : null}

      <WorkspaceToolbar>
        <RowSearch value={qInput} onChange={setQInput} />
        <FilterMenu filters={filters} />
        <FilterChips filters={filters} />
        <div className="mr-auto flex items-center gap-2 text-xs text-muted-foreground">
          {selected.size ? (
            <>
              <span className="tabular-nums">{formatNumber(selected.size)} مختار</span>
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                الغي الاختيار
              </Button>
            </>
          ) : (
            <span className="hidden sm:inline">اضغط على أي شركة عشان تشوف تفاصيلها ورسالة البداية</span>
          )}
        </div>
      </WorkspaceToolbar>

      {/* Grid */}
      <div className={`relative min-h-0 flex-1 overflow-auto bg-card ${data?.items.length ? "bg-[linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[length:100%_36px]" : ""}`}>
        {error ? (
          <div className="p-4">
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          </div>
        ) : isLoading && !data ? (
          <GridLoading />
        ) : !data || data.items.length === 0 ? (
          active ? (
            <EmptyState icon={<Loader2 className="animate-spin" />} title={EMPTY.collecting.title} description={EMPTY.collecting.body} />
          ) : (
            <EmptyState
              icon={<Search />}
              title={filtered ? EMPTY.resultsFiltered.title : EMPTY.results.title}
              description={filtered ? EMPTY.resultsFiltered.body : EMPTY.results.body}
              action={
                filtered ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQInput("")
                      setHasPhone("any")
                      setHasWebsite("any")
                      setPage(1)
                    }}
                  >
                    {EMPTY.resultsFiltered.cta}
                  </Button>
                ) : (
                  <Button asChild>
                    <Link href="/dashboard/campaigns/new">{EMPTY.results.cta}</Link>
                  </Button>
                )
              }
            />
          )
        ) : (
          <ResultsTable
            rows={data.items}
            caption={title}
            startIndex={(data.page - 1) * data.pageSize}
            selected={selected}
            onToggle={toggle}
            onToggleAll={toggleAll}
            onOpen={setOpenRow}
            renderStatus={isAi ? undefined : unlockButton}
            statusLabel="البيانات"
            aiColumns={isAi}
          />
        )}
      </div>

      <GridPager page={data?.page ?? page} pageSize={data?.pageSize ?? PAGE_SIZE} total={data?.total ?? 0} onPage={setPage} />

      <RecordSheet
        // the latest copy of the open company, so openers that land while it's open appear
        row={openRow ? (data?.items.find((r) => r.resultId === openRow.resultId) ?? openRow) : null}
        onOpenChange={(o) => !o && setOpenRow(null)}
        onStatusChanged={() => void mutate()}
        actions={(r) => (
          <>
            {r.visibility === "PREVIEW" ? (
              <Button onClick={() => setUnlockTarget(r)}>
                <Unlock aria-hidden /> افتح بيانات الشركة
              </Button>
            ) : null}
            <Button
              variant="outline"
              onClick={() => {
                setSelected(new Set([r.resultId]))
                setOpenRow(null)
                setSaveOpen(true)
              }}
            >
              <BookmarkPlus aria-hidden /> حفظ في قائمة
            </Button>
          </>
        )}
      />
      <JobDetailsSheet data={job.data} open={detailsOpen} onOpenChange={setDetailsOpen} onCancel={() => setCancelOpen(true)} onRetry={() => setRetryOpen(true)} />
      <SaveToListDialog open={saveOpen} onOpenChange={setSaveOpen} resultIds={[...selected]} onSaved={() => setSelected(new Set())} />
      <ConfirmDialog
        open={!!unlockTarget}
        onOpenChange={(o) => !o && setUnlockTarget(null)}
        title="تفتح بيانات الشركة دي؟"
        description={
          <>
            <p>هتشوف بيانات التواصل الكاملة لـ «{unlockTarget?.name}» وتقدر تصدّرها.</p>
            <p className="mt-2">
              {unlockTarget?.isDemo ? "دي شركة تجريبية — مش هيتخصم كريدت." : "هيتخصم من رصيدك تكلفة فتح شركة واحدة (الافتراضي 1 كريدت). الفتح بيتحسب مرة واحدة بس."}
            </p>
            {me.data ? <p className="mt-2">رصيدك المتاح: {formatNumber(me.data.wallet.availableCredits)} كريدت</p> : null}
          </>
        }
        confirmLabel="افتح"
        busy={unlocking}
        onConfirm={unlock}
      />
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="تلغي الحملة؟"
        description="الحملة هتتوقف بعد الدفعة الحالية. الشركات اللي اتسلمت هتفضل محفوظة ومحسوبة، والرصيد المحجوز الباقي هيرجعلك."
        confirmLabel="أيوه، الغي"
        destructive
        busy={cancelling}
        onConfirm={cancel}
      />
      <ConfirmDialog
        open={retryOpen}
        onOpenChange={setRetryOpen}
        title="تكمّل العدد الباقي؟"
        description={`هتبدأ حملة جديدة بنفس الاختيارات لـ ${formatNumber(Math.max(1, (j?.requestedCount ?? 1) - (j?.fulfilledCount ?? 0)))} شركة، وهيتحجز لها رصيد (أو معاينات) زي أي حملة.`}
        confirmLabel="ابدأ"
        busy={retrying}
        onConfirm={retry}
      />
    </Workspace>
  )
}
