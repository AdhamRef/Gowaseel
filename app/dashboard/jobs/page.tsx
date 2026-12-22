"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { ChevronLeft, Plus, Table2 } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { EMPTY } from "@/content/copy"
import { formatDate, formatNumber } from "@/lib/client/format"
import { Callout, DataTable, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, ProgressBar, focusRing } from "@/components/kit"
import { JobStatusBadge } from "@/components/kit/status-badge"
import type { JobStatus } from "@/components/kit/status"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Pagination, describeFilters, errorMessage, jobHref, type JobListItem, type Paged } from "@/components/dashboard-app/shared"

type StatusFilter = "ALL" | "RUNNING" | "COMPLETED" | "PARTIAL" | "FAILED" | "CANCELLED"

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "الكل" },
  { value: "RUNNING", label: "شغالة" },
  { value: "COMPLETED", label: "خلصت" },
  { value: "PARTIAL", label: "جزئيًا" },
  { value: "FAILED", label: "وقفت" },
  { value: "CANCELLED", label: "اتلغت" },
]

const isActive = (s: string) => s === "QUEUED" || s === "RUNNING"

function jobTitle(j: JobListItem) {
  const d = describeFilters(j.filters)
  return { title: j.campaignName || `${d.what} في ${d.where}`, sub: [j.campaignName ? `${d.what} · ${d.where}` : null, j.productMode === "AI_PROSPECTING" ? "برسايل" : null, j.mode === "PREVIEW" ? "معاينة ببلاش" : null, j.isDemo ? "تجريبي" : null].filter(Boolean).join(" · ") }
}

function Delivered({ j }: { j: JobListItem }) {
  return (
    <div className="min-w-[8rem]">
      <p className="num text-sm text-foreground">
        <span className="font-semibold">{formatNumber(j.fulfilledCount)}</span> <span className="text-muted-foreground">/ {formatNumber(j.requestedCount)}</span>
      </p>
      <div className="mt-1.5 w-28">
        <ProgressBar value={j.fulfilledCount} max={Math.max(1, j.requestedCount)} label="العملاء اللي وصلوك" tone={isActive(j.status) ? "brand" : "emerald"} />
      </div>
    </div>
  )
}

/** Every campaign is a client list. This is the index of them. */
export default function CampaignsPage() {
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<StatusFilter>("ALL")
  const qs = new URLSearchParams({ page: String(page), pageSize: "20" })
  if (status !== "ALL") qs.set("status", status)
  const { data, error, mutate, isLoading } = useSWR<Paged<JobListItem>>(`/api/search/jobs?${qs}`, fetcher, {
    keepPreviousData: true,
    refreshInterval: (d) => (d?.items.some((j) => isActive(j.status)) ? 5000 : 0),
  })
  const hasDemo = !!data?.items.some((j) => j.isDemo)

  return (
    <Page>
      <PageHeader
        title="الحملات"
        description="كل حملة قايمة عملاء: افتحها تكلّم العملاء، تعلّم اللي كلّمته، أو تنزّلها Excel."
        actions={
          <Button asChild>
            <Link href="/dashboard/campaigns/new">
              <Plus aria-hidden /> حملة جديدة
            </Link>
          </Button>
        }
      />

      {hasDemo ? (
        <Callout tone="demo" title="وضع تجريبي">
          بعض الحملات دي بيانات تجريبية — أسماء وأرقام وهمية للتجربة بس ومش بتخصم من رصيدك.
        </Callout>
      ) : null}

      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <SegmentedTabs
          label="فلترة بالحالة"
          value={status}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
          options={FILTERS}
        />
      </div>

      <Panel
        title={
          <span className="flex items-center gap-2">
            كل الحملات {data ? <span className="num text-meta font-normal text-muted-foreground">{formatNumber(data.total)}</span> : null}
          </span>
        }
        className="max-md:border-0 max-md:bg-transparent max-md:shadow-none [&>div:first-child]:max-md:hidden [&>div:last-child]:max-md:p-0"
      >
        {error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={5} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<Table2 />}
            preview={status === "ALL" ? true : undefined}
            title={status !== "ALL" ? "مفيش حملات بالحالة دي" : EMPTY.campaigns.title}
            description={status !== "ALL" ? "جرّب «الكل» عشان تشوف كل حملاتك." : EMPTY.campaigns.body}
            action={
              status !== "ALL" ? (
                <Button variant="outline" size="lg" onClick={() => setStatus("ALL")}>
                  اعرض الكل
                </Button>
              ) : (
                <Button asChild size="lg">
                  <Link href="/dashboard/campaigns/new">{EMPTY.campaigns.cta}</Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            <DataTable
              caption="قايمة الحملات"
              head={["الحملة", "العملاء", "اتخصم من رصيدك", "الحالة", "اتعملت"]}
              rows={data.items}
              renderCard={(j) => {
                const t = jobTitle(j)
                return (
                  <Link href={jobHref(j)} className={cn("block rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong", focusRing)}>
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-semibold text-foreground">{t.title}</p>
                        <p className="mt-0.5 truncate text-meta text-muted-foreground">{t.sub}</p>
                      </div>
                      <JobStatusBadge status={j.status as JobStatus} />
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-3">
                      <Delivered j={j} />
                      <span className="flex items-center gap-1 text-meta text-muted-foreground">
                        {formatDate(j.createdAt, false)} <ChevronLeft className="size-4" aria-hidden />
                      </span>
                    </div>
                  </Link>
                )
              }}
            >
              {data.items.map((j) => {
                const t = jobTitle(j)
                const href = jobHref(j)
                return (
                  <tr key={j.id} className="cursor-pointer" onClick={() => router.push(href)}>
                    <td>
                      <Link href={href} onClick={(e) => e.stopPropagation()} className={cn("block min-w-0 rounded-sm", focusRing)}>
                        <span className="block truncate font-semibold text-foreground hover:underline">{t.title}</span>
                        <span className="block truncate text-meta text-muted-foreground">{t.sub}</span>
                      </Link>
                    </td>
                    <td>
                      <Delivered j={j} />
                    </td>
                    <td className="num text-foreground">{j.mode === "PREVIEW" ? <span className="text-muted-foreground">ببلاش</span> : formatNumber(j.actualCharged)}</td>
                    <td>
                      <JobStatusBadge status={j.status as JobStatus} />
                    </td>
                    <td className="whitespace-nowrap text-meta text-muted-foreground">{formatDate(j.createdAt, false)}</td>
                  </tr>
                )
              })}
            </DataTable>
            <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </>
        )}
      </Panel>
    </Page>
  )
}
