"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { Building2, Plus, Table2, UserSearch } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { EMPTY } from "@/content/copy"
import { formatDate, formatNumber, JOB_STATUS } from "@/lib/client/format"
import { Callout, EmptyState, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, StatusPill, focusRing } from "@/components/kit"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Pagination, describeFilters, errorMessage, jobHref, type JobListItem, type Paged } from "@/components/dashboard-app/shared"

type StatusFilter = "ALL" | "RUNNING" | "COMPLETED" | "PARTIAL" | "FAILED" | "CANCELLED"

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "الكل" },
  { value: "RUNNING", label: "شغال" },
  { value: "COMPLETED", label: "اكتمل" },
  { value: "PARTIAL", label: "جزئي" },
  { value: "FAILED", label: "فشل" },
  { value: "CANCELLED", label: "اتلغى" },
]

const isActive = (s: string) => s === "QUEUED" || s === "RUNNING"

/** Every search is a table. This is the "file browser" for them. */
export default function TablesPage() {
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
        icon={<Table2 />}
        hue="blue"
        description="افتح أي حملة عشان تشوف الشركات وبيانات التواصل ورسايل البداية، تحفظ العملاء، أو تصدّر."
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
          بعض الحملات دي بيانات تجريبية — أسماء وأرقام وهمية للتجربة فقط ومش بتخصم من رصيدك.
        </Callout>
      ) : null}

      <Panel
        padded={false}
        title={<span className="flex items-center gap-2">كل الحملات {data ? <span className="text-xs font-normal text-muted-foreground tabular-nums">{formatNumber(data.total)}</span> : null}</span>}
        actions={
          <SegmentedTabs
            label="فلترة بالحالة"
            value={status}
            onChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
            options={FILTERS}
          />
        }
      >
        {error ? (
          <div className="p-4">
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          </div>
        ) : isLoading || !data ? (
          <div className="p-4">
            <LoadingRows rows={5} />
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<Table2 />}
            title={status !== "ALL" ? "مفيش حملات بالحالة دي" : "لسه معملتش أي حملة"}
            description={status !== "ALL" ? "جرّب «الكل» عشان تشوف كل حملاتك." : EMPTY.campaigns.body}
            action={
              status !== "ALL" ? (
                <Button variant="outline" onClick={() => setStatus("ALL")}>
                  عرض الكل
                </Button>
              ) : (
                <Button asChild>
                  <Link href="/dashboard/campaigns/new">حملة جديدة</Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[45rem] border-separate border-spacing-0 text-[0.8125rem]">
                <caption className="sr-only">قائمة الحملات</caption>
                <thead>
                  <tr className="[&>th]:h-9 [&>th]:border-b [&>th]:border-border [&>th]:bg-[#F8FAFC] [&>th]:px-3 [&>th]:text-start [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted-foreground">
                    <th scope="col" className="!pr-4">
                      الاسم
                    </th>
                    <th scope="col">الشركات</th>
                    <th scope="col">الكريدت</th>
                    <th scope="col">الحالة</th>
                    <th scope="col" className="!pl-4">
                      اتعمل
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((j) => {
                    const d = describeFilters(j.filters)
                    const st = JOB_STATUS[j.status] ?? { label: j.status, tone: "neutral" as const }
                    const href = jobHref(j)
                    const pct = j.requestedCount ? Math.min(100, Math.round((j.fulfilledCount / j.requestedCount) * 100)) : 0
                    return (
                      <tr key={j.id} className="group cursor-pointer [&>td]:border-b [&>td]:border-border [&>td]:px-3 [&>td]:py-2.5 [&>td]:align-middle hover:[&>td]:bg-[#F8FAFC] last:[&>td]:border-b-0" onClick={() => router.push(href)}>
                        <td className="!pr-4">
                          <Link href={href} onClick={(e) => e.stopPropagation()} className={cn("flex min-w-0 items-center gap-3 rounded-sm", focusRing)}>
                            <HueDot hue={j.intent === "BUSINESS" ? "blue" : "violet"} icon={j.intent === "BUSINESS" ? <Building2 /> : <UserSearch />} />
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-foreground group-hover:underline">{d.what}</span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {d.where}
                                {j.mode === "PREVIEW" ? " · معاينة" : ""}
                                {j.isDemo ? " · تجريبي" : ""}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td>
                          <span className="block tabular-nums text-foreground">
                            {formatNumber(j.fulfilledCount)} <span className="text-muted-foreground">/ {formatNumber(j.requestedCount)}</span>
                          </span>
                          <span aria-hidden className="mt-1 block h-1 w-20 overflow-hidden rounded-full bg-[#E9EEF4]">
                            <span className={cn("block h-full rounded-full", isActive(j.status) ? "bg-focus" : "bg-foreground/60")} style={{ width: `${pct}%` }} />
                          </span>
                        </td>
                        <td className="tabular-nums text-foreground">{j.mode === "PREVIEW" ? <span className="text-muted-foreground">مجاني</span> : formatNumber(j.actualCharged)}</td>
                        <td>
                          <StatusPill label={st.label} tone={st.tone} dot />
                        </td>
                        <td className="!pl-4 whitespace-nowrap text-xs text-muted-foreground">{formatDate(j.createdAt, false)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-3">
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </div>
          </>
        )}
      </Panel>
    </Page>
  )
}
