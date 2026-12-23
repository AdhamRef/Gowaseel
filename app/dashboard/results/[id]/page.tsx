"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { BookmarkPlus, Info, Loader2, RotateCw, Search, Sparkles, Unlock } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { Callout, EmptyState, ErrorState, Page, PageHeader, ProgressBar, StatusPill, cardBase } from "@/components/kit"
import { JobStatusBadge } from "@/components/kit/status-badge"
import type { JobStatus } from "@/components/kit/status"
import { StatementGhostLine } from "@/components/kit/statement"
import { stageLink } from "@/components/kit/stage"
import { ActionBar } from "@/components/kit/action-bar"
import { Button } from "@/components/ui/button"
import { ConfirmDialog, describeFilters, errorMessage, type Paged, type ResultRow } from "@/components/dashboard-app/shared"
import { RecordSheet, ResultsTable } from "@/components/dashboard-app/results-table"
import { ResultCard } from "@/components/dashboard-app/result-card"
import { SaveToListDialog } from "@/components/dashboard-app/save-to-list-dialog"
import { ExportExcelButton, ExportMenu } from "@/components/dashboard-app/export-buttons"
import { ACTIVE_STATUSES, JobDetailsSheet, RETRYABLE_STATUSES, aiActive, jobErrorText, type JobDetailResponse } from "@/components/dashboard-app/job-detail"
import { RelaxSuggestions } from "@/components/dashboard-app/relax-suggestions"
import { FilterChips, FilterMenu, GridLoading, GridPager, RowSearch, type Tri, type TriFilter } from "@/components/dashboard-app/table-chrome"
import { CampaignStages, RunningCard } from "@/components/dashboard-app/next-step"
import { PreviewUpgrade, ResultsTips } from "@/components/dashboard-app/results-guidance"
import { ReviewRequest } from "@/components/dashboard-app/review-request"
import { campaignStage } from "@/server/dashboard/state"
import { cn } from "@/lib/utils"
import { DASHBOARD, EMPTY } from "@/content/copy"

interface ResultsResponse extends Paged<ResultRow> {
  jobId: string
  isDemo: boolean
  status: string
}

const PAGE_SIZE = 50

/** One total under the campaign title. */
function Total({ value, label }: { value: string; label: ReactNode }) {
  return (
    <div className="min-w-0">
      <dd className="num text-h1 font-bold leading-none text-foreground">{value}</dd>
      <dt className="mt-1.5 text-meta text-muted-foreground">{label}</dt>
    </div>
  )
}

/** Ghost statement lines for the «still collecting» state. */
function CollectingPreview() {
  return (
    <ul className="divide-y divide-border rounded-lg border border-dashed border-border-strong bg-card text-start">
      <StatementGhostLine />
      <StatementGhostLine />
      <StatementGhostLine />
    </ul>
  )
}

/**
 * A campaign's client list («قايمة عملائك»): real stage progress while it fills
 * (collect → de-dup → messages → ready), then the clients — statement cards with
 * one-tap call / WhatsApp / map on phones, the spreadsheet grid from 768px —
 * with search, filters, selection → list, Excel download, a record panel per
 * client, first-visit tips and, only for a finished free preview, the offer to
 * run the same campaign in full.
 */
export default function ResultsPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [hasPhone, setHasPhone] = useState<Tri>("any")
  const [hasWebsite, setHasWebsite] = useState<Tri>("any")
  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveIds, setSaveIds] = useState<string[]>([])
  const [unlockTarget, setUnlockTarget] = useState<ResultRow | null>(null)
  const [unlocking, setUnlocking] = useState(false)
  const [openRow, setOpenRow] = useState<ResultRow | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [retryOpen, setRetryOpen] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const retryKey = useRef<string | null>(null)
  const wallet = useSWR<{ availableCredits: number; creditsPerRecord: number; unlockCostCredits: number }>(unlockTarget ? "/api/wallet" : null, fetcher)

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
  const clearFilters = () => {
    setQInput("")
    setHasPhone("any")
    setHasWebsite("any")
    setPage(1)
  }

  // Collection / messages just finished: polling stops, so fetch the rows once more — otherwise the
  // last poll can predate the final messages and they stay hidden until a reload.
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
  /** Save the selection — or, with nothing selected, every client on this page. */
  function openSave(ids?: string[]) {
    setSaveIds(ids ?? (selected.size ? [...selected] : (data?.items ?? []).map((r) => r.resultId)))
    setSaveOpen(true)
  }

  async function unlock() {
    if (!unlockTarget) return
    setUnlocking(true)
    try {
      const res = await api<{ result: { chargedCredits: number } }>(`/api/results/${unlockTarget.resultId}/unlock`, { method: "POST" })
      toast.success(res.result.chargedCredits > 0 ? "بيانات العميل اتفتحت واتخصم من رصيدك" : "بيانات العميل اتفتحت")
      setUnlockTarget(null)
      setOpenRow(null)
      mutate()
      void wallet.mutate()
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
  const title = j ? j.campaignName || `${d.what} في ${d.where}` : "الحملة"
  const stage = j ? campaignStage({ status: j.status, ai: isAi, aiStatus: j.ai?.status ?? null }) : "done"
  // The visible list can be a poll ahead of the job row; never show fewer than it holds.
  const delivered = j ? Math.max(j.fulfilledCount, data && !filtered ? data.total : 0) : 0
  const missing = j ? Math.max(0, j.requestedCount - delivered) : 0
  const errText = j && !active ? jobErrorText(j) : null
  const isDemo = !!data?.isDemo || !!j?.isDemo
  const previewCount = data?.items.filter((r) => r.visibility === "PREVIEW").length ?? 0
  const hasRows = !!data && data.items.length > 0
  const exportEndpoint = `/api/search/jobs/${id}/export`
  const cpr = Math.max(1, wallet.data?.creditsPerRecord ?? 1)

  const unlockButton = (r: ResultRow) =>
    r.visibility === "PREVIEW" ? (
      <Button size="sm" variant="outline" className="h-8 px-2.5" onClick={() => setUnlockTarget(r)}>
        <Unlock className="size-3.5" aria-hidden /> افتح
      </Button>
    ) : (
      <StatusPill label="مفتوح" tone="success" />
    )

  const meta = j ? (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <JobStatusBadge status={j.status as JobStatus} />
      <span>{[d.what, d.where].join(" · ")}</span>
      <span aria-hidden>·</span>
      <span>{formatDate(j.createdAt, false)}</span>
      {j.mode === "PREVIEW" ? <StatusPill label="معاينة ببلاش" tone="info" /> : null}
    </span>
  ) : null

  return (
    <Page className="pb-32 md:pb-16">
      <PageHeader
        back={{ href: "/dashboard/jobs", label: "حملاتك" }}
        title={title}
        description={meta}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDetailsOpen(true)}>
              <Info aria-hidden /> تفاصيل الحملة
            </Button>
            <span className="hidden md:contents">
              <ExportMenu endpoint={exportEndpoint} disabled={!data || data.total === 0} />
              <Button size="sm" disabled={!hasRows} onClick={() => openSave()}>
                <BookmarkPlus aria-hidden /> احفظ في قايمة{selected.size ? ` (${formatNumber(selected.size)})` : ""}
              </Button>
            </span>
          </>
        }
      />

      {/* Delivered so far */}
      {j && !active && delivered > 0 ? (
        <dl className={cn(cardBase, "grid grid-cols-3 gap-3 px-4 py-4 sm:flex sm:flex-wrap sm:gap-x-10 sm:px-6")}>
          <Total value={formatNumber(delivered)} label={`عميل وصلك من ${formatNumber(j.requestedCount)}`} />
          {j.duplicateCount > 0 ? <Total value={formatNumber(j.duplicateCount)} label={<>مكرر شلناه<span className="max-sm:hidden"> من غير ما يتحسب عليك</span></>} /> : null}
          {(j.mode === "PREVIEW" || isDemo) ? null : <Total value={formatNumber(j.actualCharged)} label="اتخصم من رصيدك" />}
        </dl>
      ) : null}

      {/* Live progress */}
      {j && active ? (
        <RunningCard
          title={j.cancelRequested ? "جاري الإلغاء. هيتوقف بعد الدفعة الحالية" : stage === "queued" ? DASHBOARD.stages.QUEUED : DASHBOARD.stages.RUNNING}
          state={{ kind: "running", stage, campaign: { id: j.id, label: title, status: j.status, mode: j.mode, ai: isAi, requestedCount: j.requestedCount, fulfilledCount: delivered, duplicateCount: j.duplicateCount, aiStatus: j.ai?.status ?? null, createdAt: new Date(j.createdAt), finishedAt: null, repeatHref: "" } }}
          action={
            j.cancelRequested ? (
              <span />
            ) : (
              <button type="button" onClick={() => setCancelOpen(true)} className={stageLink}>
                الغي الحملة
              </button>
            )
          }
        />
      ) : null}

      {/* First messages phase */}
      {j?.ai && !active && aiRunning ? (
        <section aria-live="polite" className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden />
            {DASHBOARD.stages.AI} اتجهز <span className="num">{formatNumber(j.ai.delivered)}</span> من <span className="num">{formatNumber(Math.min(j.ai.requested, delivered) || j.ai.requested)}</span>
          </p>
          <CampaignStages stage={stage} ai />
          <ProgressBar value={Math.round((j.ai.delivered / Math.max(1, Math.min(j.ai.requested, delivered) || j.ai.requested)) * 100)} label="الرسايل الأولى اللي اتجهزت" />
        </section>
      ) : j?.ai && !active && (j.ai.status === "FAILED" || j.ai.status === "PARTIAL") ? (
        <Callout tone="warning">{j.ai.errorMessage ?? "بعض الرسايل متجهزتش — رصيدها رجعلك."} العملاء وبياناتهم محفوظين في الحملة.</Callout>
      ) : null}

      {isDemo ? (
        <Callout tone="demo" title="وضع تجريبي">
          دي بيانات وهمية للتجربة بس — مش عملاء حقيقيين، والأرقام مش للاتصال، ومش بتخصم من رصيدك المدفوع.
        </Callout>
      ) : null}
      {/* Decision point: a finished free preview → the same campaign in full. */}
      {j && j.mode === "PREVIEW" && !active && !isDemo && delivered > 0 ? (
        <PreviewUpgrade job={j} />
      ) : previewCount > 0 ? (
        <Callout tone="info">في عملاء معاينة: بيانات التواصل مخفية جزئيًا. افتح أي عميل من رصيدك عشان تشوفها كاملة وتقدر تنزّلها.</Callout>
      ) : null}
      {!errText && j && j.mode === "PAID" && !isDemo && j.status === "PARTIAL" && missing > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 shadow-card">
          <p className="min-w-0 flex-1 basis-56 text-sm text-foreground">
            لقينا <span className="num">{formatNumber(delivered)}</span> من <span className="num">{formatNumber(j.requestedCount)}</span>. الباقي (<span className="num">{formatNumber(missing)}</span>) ما اتخصمش من رصيدك.
          </p>
          <Button variant="outline" onClick={() => setRetryOpen(true)}>
            <RotateCw aria-hidden /> كمّل العدد الباقي
          </Button>
        </div>
      ) : null}
      {errText ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning-ink">
          <span className="min-w-0 flex-1">{errText}</span>
          {j && RETRYABLE_STATUSES.includes(j.status) ? (
            <Button size="sm" variant="outline" onClick={() => setRetryOpen(true)}>
              <RotateCw aria-hidden /> كمّل العدد الباقي
            </Button>
          ) : null}
        </div>
      ) : null}
      {j && !active && j.relaxSuggestions?.length ? <RelaxSuggestions items={j.relaxSuggestions} /> : null}
      {j && !active && !aiRunning && data && data.total > 0 && !filtered ? <ResultsTips ai={isAi} /> : null}
      {j && j.mode === "PAID" && !active && !isDemo && delivered > 0 ? <ReviewRequest /> : null}

      {/* The list */}
      <section aria-label="قايمة العملاء" className="overflow-hidden rounded-2xl border border-border bg-card shadow-card max-md:-mx-1 max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:shadow-none">
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-4 py-3 max-md:rounded-xl max-md:border max-md:px-3 lg:px-5">
          <div className="min-w-0 flex-1 sm:flex-none">
            <RowSearch value={qInput} onChange={setQInput} />
          </div>
          <FilterMenu filters={filters} />
          <FilterChips filters={filters} />
          <div className="ms-auto hidden items-center gap-2 text-meta text-muted-foreground md:flex">
            {selected.size ? (
              <>
                <span className="num">{formatNumber(selected.size)} مختار</span>
                <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                  الغي الاختيار
                </Button>
              </>
            ) : (
              <span>اضغط على أي عميل تشوف تفاصيله{isAi ? " ورسالته الأولى" : ""}</span>
            )}
          </div>
        </div>

        {error ? (
          <div className="p-4">
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          </div>
        ) : isLoading && !data ? (
          <GridLoading />
        ) : !hasRows ? (
          <div className="p-4 max-md:px-0">
            {active ? (
              <EmptyState icon={<Loader2 className="animate-spin motion-reduce:animate-none" />} title={EMPTY.collecting.title} description={EMPTY.collecting.body} preview={<CollectingPreview />} />
            ) : (
              <EmptyState
                icon={<Search />}
                preview
                title={filtered ? EMPTY.resultsFiltered.title : EMPTY.results.title}
                description={filtered ? EMPTY.resultsFiltered.body : EMPTY.results.body}
                action={
                  filtered ? (
                    <Button variant="outline" size="lg" onClick={clearFilters}>
                      {EMPTY.resultsFiltered.cta}
                    </Button>
                  ) : (
                    <Button asChild size="lg">
                      <Link href="/dashboard/campaigns/new">{EMPTY.results.cta}</Link>
                    </Button>
                  )
                }
              />
            )}
          </div>
        ) : (
          <>
            {/* Phones: statement cards with one-tap contact */}
            <ul aria-label={title} className="grid gap-3 pt-3 md:hidden">
              {data.items.map((r, i) => (
                <li key={r.resultId}>
                  <ResultCard
                    row={r}
                    index={(data.page - 1) * data.pageSize + i + 1}
                    onOpen={setOpenRow}
                    onStatusChanged={() => void mutate()}
                    onUnlock={setUnlockTarget}
                    selected={selected.has(r.resultId)}
                    onToggle={toggle}
                  />
                </li>
              ))}
            </ul>
            {/* Tablets and up: the grid */}
            <div className="relative hidden max-h-[calc(100dvh-13rem)] min-h-[20rem] overflow-auto md:block">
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
            </div>
          </>
        )}
        <div className="max-md:mt-3 max-md:overflow-hidden max-md:rounded-xl max-md:border">
          <GridPager page={data?.page ?? page} pageSize={data?.pageSize ?? PAGE_SIZE} total={data?.total ?? 0} onPage={setPage} />
        </div>
      </section>

      {/* Phones: one sticky bar — download + save */}
      {hasRows ? (
        <ActionBar>
          <div className="grid grid-cols-2 gap-2">
            <ExportExcelButton endpoint={exportEndpoint} size="lg" className="w-full" />
            <Button size="lg" className="w-full" onClick={() => openSave()}>
              <BookmarkPlus aria-hidden /> {selected.size ? `احفظ (${formatNumber(selected.size)})` : "احفظ في قايمة"}
            </Button>
          </div>
        </ActionBar>
      ) : null}

      <RecordSheet
        // the latest copy of the open client, so messages that land while it's open appear
        row={openRow ? (data?.items.find((r) => r.resultId === openRow.resultId) ?? openRow) : null}
        onOpenChange={(o) => !o && setOpenRow(null)}
        onStatusChanged={() => void mutate()}
        actions={(r) => (
          <>
            {r.visibility === "PREVIEW" ? (
              <Button onClick={() => setUnlockTarget(r)}>
                <Unlock aria-hidden /> افتح بيانات العميل
              </Button>
            ) : null}
            <Button
              variant="outline"
              onClick={() => {
                setOpenRow(null)
                openSave([r.resultId])
              }}
            >
              <BookmarkPlus aria-hidden /> احفظ في قايمة
            </Button>
          </>
        )}
      />
      <JobDetailsSheet data={job.data} open={detailsOpen} onOpenChange={setDetailsOpen} onCancel={() => setCancelOpen(true)} onRetry={() => setRetryOpen(true)} />
      <SaveToListDialog open={saveOpen} onOpenChange={setSaveOpen} resultIds={saveIds} onSaved={() => setSelected(new Set())} />
      <ConfirmDialog
        open={!!unlockTarget}
        onOpenChange={(o) => !o && setUnlockTarget(null)}
        title="تفتح بيانات العميل ده؟"
        description={
          <>
            <p>هتشوف بيانات التواصل الكاملة لـ«{unlockTarget?.name}» وتقدر تنزّلها في ملف Excel.</p>
            <p className="mt-2">{unlockTarget?.isDemo ? "ده عميل تجريبي — مش هيتخصم حاجة من رصيدك." : "هيتخصم من رصيدك تمن عميل واحد، ومرة واحدة بس."}</p>
            {wallet.data ? (
              <p className="mt-2">
                رصيدك يكفي <span className="num font-semibold text-foreground">{formatNumber(Math.floor(wallet.data.availableCredits / cpr))}</span> عميل.
              </p>
            ) : null}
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
        description="الحملة هتتوقف بعد الدفعة الحالية. العملاء اللي وصلوك هيفضلوا محفوظين ومحسوبين، والرصيد المحجوز الباقي هيرجعلك."
        confirmLabel="أيوه، الغي"
        destructive
        busy={cancelling}
        onConfirm={cancel}
      />
      <ConfirmDialog
        open={retryOpen}
        onOpenChange={setRetryOpen}
        title="تكمّل العدد الباقي؟"
        description={`هتبدأ حملة جديدة بنفس الاختيارات لـ${formatNumber(Math.max(1, (j?.requestedCount ?? 1) - (j?.fulfilledCount ?? 0)))} عميل، وهيتحجز لها رصيد (أو معاينات) زي أي حملة.`}
        confirmLabel="ابدأ"
        busy={retrying}
        onConfirm={retry}
      />
    </Page>
  )
}
