"use client"

import { useState } from "react"
import useSWR from "swr"
import { Database } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { ErrorState, LoadingRows, Page, PageHeader } from "@/components/kit"
import { SegmentedTabs } from "@/components/kit/tabs"
import { errorMessage } from "@/components/admin-app/shared"
import type { DcFilters } from "@/components/data-center/shared"
import { DcOverview, type DcStats } from "./overview"
import { DcExplorer } from "./explorer"
import { DcAccess } from "./access"

type Tab = "overview" | "explore" | "access"

/**
 * Data center: every business any campaign has found, stored once and kept
 * (docs/DATA_CENTER.md). Overview → explore (filters, detail, CSV) → access
 * (open it for chosen customers). OPERATORs get a read-only view.
 */
export function DataCenterConsole({ canEdit }: { canEdit: boolean }) {
  const [tab, setTab] = useState<Tab>("overview")
  const [filters, setFilters] = useState<DcFilters>({})
  const { data, error, isLoading, mutate } = useSWR<DcStats>("/api/admin/data-center/stats", fetcher, { revalidateOnFocus: false })

  const explore = (f: DcFilters) => {
    setFilters(f)
    setTab("explore")
  }

  return (
    <Page>
      <PageHeader
        title="مركز البيانات"
        icon={<Database />}
        hue="plum"
        description="كل شركة لقتها أي حملة بتتحفظ هنا مرة واحدة وبتفضل — حتى لو أكتر من عميل لقاها. استكشفها، وافتحها لعملاء معيّنين."
        actions={data ? <span className="text-sm text-muted-foreground tabular-nums">{formatNumber(data.total)} شركة</span> : undefined}
      />
      <SegmentedTabs
        label="أقسام مركز البيانات"
        value={tab}
        onChange={setTab}
        options={[
          { value: "overview", label: "نظرة عامة" },
          { value: "explore", label: "استكشف الشركات" },
          { value: "access", label: "وصول العملاء", count: data?.activeGrants || undefined },
        ]}
      />
      {tab === "overview" ? (
        error ? (
          <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={6} />
        ) : (
          <DcOverview stats={data} onExplore={explore} />
        )
      ) : tab === "explore" ? (
        <DcExplorer filters={filters} onFilters={setFilters} sources={(data?.bySource ?? []).map((s) => s.key).filter((k): k is string => !!k)} canExport={canEdit} />
      ) : (
        <DcAccess canEdit={canEdit} />
      )}
    </Page>
  )
}
