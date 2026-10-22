"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Star } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { EMPTY } from "@/content/copy"
import { EmptyState, ErrorState, Workspace } from "@/components/kit"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { errorMessage, type Paged, type ProspectStatus, type ResultRow } from "@/components/dashboard-app/shared"
import { RecordSheet, ResultsTable } from "@/components/dashboard-app/results-table"
import { GridLoading, GridPager, RowSearch } from "@/components/dashboard-app/table-chrome"
import { WorkspaceHeader, WorkspaceToolbar } from "@/components/dashboard-app/workspace"

type Filter = "ALL" | Exclude<ProspectStatus, "NEW">
const PAGE_SIZE = 50

/** Leads the customer saved or worked on, across all campaigns. */
export default function ProspectsPage() {
  const [filter, setFilter] = useState<Filter>("ALL")
  const [page, setPage] = useState(1)
  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [openRow, setOpenRow] = useState<ResultRow | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput.trim())
      setPage(1)
    }, 400)
    return () => clearTimeout(t)
  }, [qInput])

  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (filter !== "ALL") qs.set("prospectStatus", filter)
  if (q) qs.set("q", q)
  const { data, error, isLoading, mutate } = useSWR<Paged<ResultRow>>(`/api/prospects?${qs}`, fetcher, { keepPreviousData: true })

  return (
    <Workspace className="h-[calc(100dvh-3rem)] min-h-0 lg:h-dvh">
      <WorkspaceHeader icon={<Star />} hue="violet" crumbs={[{ label: "العملاء المحفوظين" }]} />
      <WorkspaceToolbar>
        <SegmentedTabs
          label="حالة التواصل"
          value={filter}
          onChange={(v) => {
            setFilter(v)
            setPage(1)
          }}
          options={[
            { value: "ALL", label: "الكل" },
            { value: "SAVED", label: "محفوظ" },
            { value: "CONTACTED", label: "اتواصلت" },
            { value: "INTERESTED", label: "مهتم" },
            { value: "NOT_INTERESTED", label: "مش مهتم" },
          ]}
        />
        <RowSearch value={qInput} onChange={setQInput} />
      </WorkspaceToolbar>
      <div className="relative min-h-0 flex-1 overflow-auto bg-white">
        {error ? (
          <div className="p-4">
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          </div>
        ) : isLoading && !data ? (
          <GridLoading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            icon={<Star />}
            title={filter === "ALL" && !q ? "لسه محفظتش شركات" : "مفيش شركات بالفلتر ده"}
            description={EMPTY.prospects.body}
            action={
              <Button asChild>
                <Link href="/dashboard/jobs">{EMPTY.prospects.cta}</Link>
              </Button>
            }
          />
        ) : (
          <ResultsTable rows={data.items} caption="العملاء المحفوظين" startIndex={(data.page - 1) * data.pageSize} onOpen={setOpenRow} aiColumns />
        )}
      </div>
      <GridPager page={data?.page ?? page} pageSize={data?.pageSize ?? PAGE_SIZE} total={data?.total ?? 0} onPage={setPage} />
      <RecordSheet
        row={openRow}
        onOpenChange={(o) => !o && setOpenRow(null)}
        onStatusChanged={() => void mutate()}
        actions={(r) => (
          <Button asChild variant="outline">
            <Link href={`/dashboard/results/${r.jobId}`}>افتح الحملة</Link>
          </Button>
        )}
      />
    </Workspace>
  )
}
