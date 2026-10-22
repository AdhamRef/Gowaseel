"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Building2, Search, UserSearch } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { ERROR_CODE_AR, JOB_STATUS, formatDate, formatNumber } from "@/lib/client/format"
import { getCategory } from "@/server/taxonomy/categories"
import { getGovernorate } from "@/server/taxonomy/geo"
import { DataTable, EmptyState, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Pager } from "@/components/admin-app/shared"
import { egp, errMsg } from "./shared"

export interface JobFilters {
  intent?: string
  categoryKey?: string | null
  keywords?: string | null
  governorateKey?: string
  cityKey?: string | null
  districtKey?: string | null
  requirePhone?: boolean
  requireWebsite?: boolean
}

interface JobListItem {
  id: string
  userId: string
  intent: string
  mode: string
  filters: JobFilters | null
  status: string
  requestedCount: number
  fulfilledCount: number
  reservedCredits: number
  actualCharged: number
  releasedCredits: number
  rawCount: number
  duplicateCount: number
  rejectedCount: number
  costActualEgp: number
  attempts: number
  isDemo: boolean
  errorCode: string | null
  createdAt: string
  finishedAt: string | null
}

export function filtersLabel(f: JobFilters | null | undefined) {
  if (!f) return "—"
  const parts = [getCategory(f.categoryKey)?.ar ?? f.categoryKey ?? (f.keywords ? `"${f.keywords}"` : null), getGovernorate(f.governorateKey)?.ar ?? f.governorateKey].filter(Boolean)
  return parts.join(" · ") || "—"
}

const num = (s: string) => <span className="block text-end">{s}</span>

export function JobsList() {
  const [status, setStatus] = useState("")
  const [page, setPage] = useState(1)
  const qs = new URLSearchParams({ page: String(page), ...(status ? { status } : {}) })
  const { data, error, isLoading, mutate } = useSWR<{ total: number; page: number; pageSize: number; items: JobListItem[] }>(`/api/admin/jobs?${qs}`, fetcher)

  return (
    <Page>
      <PageHeader title="عمليات البحث" icon={<Search />} hue="blue" description="كل عمليات البحث مع حالتها وتكلفتها الداخلية (تقدير USAGE)." />

      <Panel padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="overflow-x-auto">
            <SegmentedTabs
              label="فلتر الحالة"
              value={status || "ALL"}
              onChange={(v) => {
                setStatus(v === "ALL" ? "" : v)
                setPage(1)
              }}
              options={[{ value: "ALL", label: "كل الحالات" }, ...Object.entries(JOB_STATUS).map(([k, v]) => ({ value: k, label: v.label }))]}
            />
          </div>
          {data ? <p className="text-[0.8125rem] text-muted-foreground tabular-nums">الإجمالي: {formatNumber(data.total)}</p> : null}
        </div>

        <div className="p-4">
          {error ? (
            <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
          ) : isLoading || !data ? (
            <LoadingRows rows={6} />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<Search />}
              title={status ? "مفيش عمليات بالحالة دي" : "مفيش عمليات بحث لسه"}
              action={
                status ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setStatus("")
                      setPage(1)
                    }}
                  >
                    كل الحالات
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <DataTable
                caption="عمليات البحث"
                head={["البحث", "الحالة", num("مطلوب / مسلّم"), num("كريدت (محجوز/مخصوم/راجع)"), num("خام / مكرر / مرفوض"), num("التكلفة"), num("محاولات"), "التاريخ"]}
                className="[&_table]:min-w-[56.25rem]"
              >
                {data.items.map((j) => {
                  const st = JOB_STATUS[j.status] ?? { label: j.status, tone: "neutral" as const }
                  return (
                    <tr key={j.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <HueDot hue={j.intent === "BUSINESS" ? "blue" : "violet"} icon={j.intent === "BUSINESS" ? <Building2 /> : <UserSearch />} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Link href={`/admin/jobs/${j.id}`} className="font-medium text-foreground hover:underline">
                                {filtersLabel(j.filters)}
                              </Link>
                              {j.isDemo ? <StatusPill label="تجريبي" tone="warning" /> : null}
                            </div>
                            <p className="mt-0.5 font-mono text-xs text-muted-foreground">{j.id.slice(-8)}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusPill label={st.label} tone={st.tone} dot />
                        {j.errorCode ? <p className="mt-1 max-w-48 whitespace-normal text-xs text-muted-foreground">{ERROR_CODE_AR[j.errorCode] ?? j.errorCode}</p> : null}
                      </td>
                      <td className="text-end tabular-nums">
                        {formatNumber(j.requestedCount)} / {formatNumber(j.fulfilledCount)}
                      </td>
                      <td className="text-end text-xs tabular-nums text-muted-foreground">
                        {j.reservedCredits} / {j.actualCharged} / {j.releasedCredits}
                      </td>
                      <td className="text-end text-xs tabular-nums text-muted-foreground">
                        {j.rawCount} / {j.duplicateCount} / {j.rejectedCount}
                      </td>
                      <td className="text-end tabular-nums">{egp(j.costActualEgp)}</td>
                      <td className="text-end tabular-nums">{j.attempts}</td>
                      <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(j.createdAt)}</td>
                    </tr>
                  )
                })}
              </DataTable>
              <Pager page={data.page ?? page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </>
          )}
        </div>
      </Panel>
    </Page>
  )
}
