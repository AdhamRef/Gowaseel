"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { Building2, Search, UserSearch } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { ERROR_CODE_AR, JOB_STATUS, formatDate, formatNumber } from "@/lib/client/format"
import { getCategory } from "@/server/taxonomy/categories"
import { getGovernorate } from "@/server/taxonomy/geo"
import { EmptyState, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, ProgressBar, StatusPill } from "@/components/kit"
import { DataTable } from "@/components/admin-app/auto-table"
import { Button } from "@/components/ui/button"
import { AdminTabs } from "@/components/admin-app/admin-tabs"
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
  user?: { id: string; name: string | null; email: string } | null
}

export function filtersLabel(f: JobFilters | null | undefined) {
  if (!f) return "—"
  const parts = [getCategory(f.categoryKey)?.ar ?? f.categoryKey ?? (f.keywords ? `"${f.keywords}"` : null), getGovernorate(f.governorateKey)?.ar ?? f.governorateKey].filter(Boolean)
  return parts.join(" · ") || "—"
}

const num = (s: string) => <span className="block text-end">{s}</span>

export function JobsList({ initialStatus = "" }: { initialStatus?: string }) {
  const [status, setStatus] = useState(initialStatus in JOB_STATUS ? initialStatus : "")
  const [page, setPage] = useState(1)
  const qs = new URLSearchParams({ page: String(page), ...(status ? { status } : {}) })
  const { data, error, isLoading, mutate } = useSWR<{ total: number; page: number; pageSize: number; items: JobListItem[] }>(`/api/admin/jobs?${qs}`, fetcher)

  return (
    <Page>
      <PageHeader title="الحملات" description="كل حملة: وصلت لفين، واتخصم كام، وكلفتنا كام." />

      <Panel padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
          <AdminTabs
              label="فلتر الحالة"
              value={status || "ALL"}
              onChange={(v) => {
                setStatus(v === "ALL" ? "" : v)
                setPage(1)
              }}
              options={[{ value: "ALL", label: "كل الحالات" }, ...Object.entries(JOB_STATUS).map(([k, v]) => ({ value: k, label: v.label }))]}
            />
          {data ? <p className="text-sm text-muted-foreground num">الإجمالي: {formatNumber(data.total)}</p> : null}
        </div>

        <div className="p-5 sm:p-6">
          {error ? (
            <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
          ) : isLoading || !data ? (
            <LoadingRows rows={6} />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<Search />}
              title={status ? "مفيش حملات بالحالة دي" : "مفيش حملات لسه"}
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
                caption="الحملات"
                head={["الحملة", "الحالة", "اتسلّم", num("اتخصم من العميل"), num("كلفتنا"), "التاريخ"]}
                className="[&_table]:min-w-[52rem]"
              >
                {data.items.map((j) => {
                  const st = JOB_STATUS[j.status] ?? { label: "حالة تانية", tone: "neutral" as const }
                  return (
                    <tr key={j.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <HueDot hue={j.intent === "BUSINESS" ? "blue" : "violet"} icon={j.intent === "BUSINESS" ? <Building2 /> : <UserSearch />} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Link href={`/admin/jobs/${j.id}`} className="inline-flex min-h-11 items-center font-medium text-foreground hover:underline md:min-h-0">
                                {filtersLabel(j.filters)}
                              </Link>
                              {j.isDemo ? <StatusPill label="تجريبي" tone="warning" /> : null}
                            </div>
                            {j.user ? <p className="max-w-52 truncate text-xs text-muted-foreground">{j.user.name || <bdi dir="ltr">{j.user.email}</bdi>}</p> : null}
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusPill label={st.label} tone={st.tone} dot />
                        {j.errorCode ? <p className="mt-1 max-w-48 whitespace-normal text-xs text-muted-foreground">{ERROR_CODE_AR[j.errorCode] ?? "سبب تاني، افتح التفاصيل"}</p> : null}
                      </td>
                      <td>
                        <div className="min-w-36 max-w-48">
                          <p className="num text-sm">
                            <strong className="font-semibold text-foreground">{formatNumber(j.fulfilledCount)}</strong>
                            <span className="text-muted-foreground"> من {formatNumber(j.requestedCount)}</span>
                          </p>
                          <div className="mt-1.5">
                            <ProgressBar value={j.fulfilledCount} max={Math.max(1, j.requestedCount)} label={`اتسلّم ${j.fulfilledCount} من ${j.requestedCount}`} tone={j.status === "COMPLETED" ? "emerald" : "brand"} />
                          </div>
                        </div>
                      </td>
                      <td className="text-end num">
                        {formatNumber(j.actualCharged)}
                        {j.reservedCredits ? <p className="text-xs text-muted-foreground">محجوز {formatNumber(j.reservedCredits)}</p> : null}
                      </td>
                      <td className="text-end num">{egp(j.costActualEgp)}</td>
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
