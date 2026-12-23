"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Star } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { EMPTY } from "@/content/copy"
import { EmptyState, ErrorState, Page, PageHeader } from "@/components/kit"
import { StatementLine } from "@/components/kit/statement"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { errorMessage, type Paged, type ProspectStatus, type ResultRow } from "@/components/dashboard-app/shared"
import { RecordSheet, ResultsTable } from "@/components/dashboard-app/results-table"
import { ResultCard } from "@/components/dashboard-app/result-card"
import { GridLoading, GridPager, RowSearch } from "@/components/dashboard-app/table-chrome"

type Filter = "ALL" | Exclude<ProspectStatus, "NEW">
const PAGE_SIZE = 50

const FILTERS: { value: Filter; label: string }[] = [
  { value: "ALL", label: "الكل" },
  { value: "CONTACTED", label: "اتواصلت" },
  { value: "INTERESTED", label: "مهتم" },
  { value: "SAVED", label: "محفوظ" },
  { value: "NOT_INTERESTED", label: "مش مهتم" },
]

/** Labelled sample of what lands here (not real data). */
function ProspectsPreview() {
  return (
    <div>
    <p className="mb-2 text-meta text-subtle-foreground">شكلها هيبقى كده (مثال)</p>
    <ul className="divide-y divide-border rounded-lg border border-dashed border-border-strong bg-card text-start">
      <StatementLine name="مطعم مثال" sub="مطاعم · المعادي" credit="اتواصلت" />
      <StatementLine name="عيادة مثال" sub="عيادات أسنان · الدقي" credit="مهتم" />
    </ul>
    </div>
  )
}

/** Clients the customer contacted or marked, across all campaigns («العملاء اللي بتتابعهم»). */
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
  const untouched = filter === "ALL" && !q
  const hasRows = !!data && data.items.length > 0

  return (
    <Page>
      <PageHeader title="العملاء اللي بتتابعهم" description="كل عميل علّمته «اتواصلت» أو «مهتم» أو حفظته، من كل حملاتك في مكان واحد." />

      {!(untouched && data && !hasRows) ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
            <SegmentedTabs
              label="حالة التواصل"
              value={filter}
              onChange={(v) => {
                setFilter(v)
                setPage(1)
              }}
              options={FILTERS}
            />
          </div>
          <div className="sm:ms-auto">
            <RowSearch value={qInput} onChange={setQInput} />
          </div>
        </div>
      ) : null}

      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : isLoading && !data ? (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <GridLoading />
        </div>
      ) : !hasRows ? (
        <EmptyState
          icon={<Star />}
          preview={untouched ? <ProspectsPreview /> : undefined}
          title={untouched ? EMPTY.prospects.title : "مفيش عملاء بالفلتر ده"}
          description={untouched ? EMPTY.prospects.body : "جرّب «الكل» أو امسح البحث."}
          action={
            untouched ? (
              <Button asChild size="lg">
                <Link href="/dashboard/jobs">{EMPTY.prospects.cta}</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setFilter("ALL")
                  setQInput("")
                }}
              >
                اعرض الكل
              </Button>
            )
          }
        />
      ) : (
        <section aria-label="العملاء اللي بتتابعهم" className="md:overflow-hidden md:rounded-2xl md:border md:bg-card md:shadow-card">
          <ul className="grid gap-3 md:hidden">
            {data.items.map((r) => (
              <li key={r.resultId}>
                <ResultCard row={r} onOpen={setOpenRow} onStatusChanged={() => void mutate()} />
              </li>
            ))}
          </ul>
          <div className="relative hidden max-h-[calc(100dvh-14rem)] min-h-[16rem] overflow-auto md:block">
            <ResultsTable rows={data.items} caption="العملاء اللي بتتابعهم" startIndex={(data.page - 1) * data.pageSize} onOpen={setOpenRow} aiColumns={data.items.some((r) => r.insight)} />
          </div>
          <div className="max-md:mt-3 max-md:overflow-hidden max-md:rounded-2xl max-md:border">
            <GridPager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </div>
        </section>
      )}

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
    </Page>
  )
}
