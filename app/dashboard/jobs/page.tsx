"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Plus, Table2 } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { EMPTY } from "@/content/copy"
import { Callout, EmptyState, ErrorState, Page, PageHeader, SkeletonBlock } from "@/components/kit"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { CampaignCard } from "@/components/dashboard-app/campaign-card"
import { Pagination, errorMessage, type JobListItem, type Paged } from "@/components/dashboard-app/shared"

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

/** Every campaign is a client list. This is the index of them. */
export default function CampaignsPage() {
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
        title="حملاتك"
        description="كل حملة قايمة عملاء. افتحها، كلّمهم، وعلّم اللي كلّمته."
        actions={
          data && data.total === 0 && status === "ALL" ? null : (
            <Button asChild>
              <Link href="/dashboard/campaigns/new">
                <Plus aria-hidden /> حملة جديدة
              </Link>
            </Button>
          )
        }
      />

      {hasDemo ? (
        <Callout tone="demo" title="وضع تجريبي">
          بعض الحملات دي بيانات تجريبية — أسماء وأرقام وهمية للتجربة بس ومش بتخصم من رصيدك.
        </Callout>
      ) : null}

      {data && data.total === 0 && status === "ALL" ? null : (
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
      )}

      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="جاري التحميل">
          {[0, 1, 2].map((i) => (
            <SkeletonBlock key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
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
        <section aria-label="قايمة الحملات">
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.items.map((j) => (
              <li key={j.id}>
                <CampaignCard job={j} />
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </section>
      )}
    </Page>
  )
}
