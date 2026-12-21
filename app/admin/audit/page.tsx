"use client"

import { useState } from "react"
import useSWR from "swr"
import { FileClock } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { DataTable, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { errorMessage, JsonDetails, Pager } from "@/components/admin-app/shared"

interface AuditItem {
  id: string
  entity: string
  entityId: string
  action: string
  meta: unknown
  actorRole: string | null
  createdAt: string
  byUser: { email: string; name: string | null } | null
}

const ENTITY_SUGGESTIONS = ["PaymentOrder", "User", "CreditPackage", "AdminConfig", "CourseEnrollment", "Course", "SuppressionEntry", "Provider", "SearchJob"]

export default function AdminAuditPage() {
  const [entity, setEntity] = useState("")
  const [action, setAction] = useState("")
  const [filters, setFilters] = useState({ entity: "", action: "" })
  const [page, setPage] = useState(1)

  const qs = new URLSearchParams()
  if (filters.entity) qs.set("entity", filters.entity)
  if (filters.action) qs.set("action", filters.action)
  if (page > 1) qs.set("page", String(page))
  const { data, error, isLoading, mutate } = useSWR<{ total: number; page: number; items: AuditItem[] }>(`/api/admin/audit?${qs.toString()}`, fetcher)

  return (
    <Page>
      <PageHeader title="سجل التدقيق" icon={<FileClock />} hue="slate" description="كل إجراء حساس بيتسجّل هنا ومش بيتمسح. الفلترة بالمطابقة الكاملة للاسم." />

      <Panel padded={false}>
        <form
          className="flex flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setFilters({ entity: entity.trim(), action: action.trim().toUpperCase() })
          }}
        >
          <div className="flex items-center gap-2">
            <Label htmlFor="audit-entity" className="shrink-0 text-xs font-normal text-muted-foreground">
              الكيان (entity)
            </Label>
            <Input id="audit-entity" dir="ltr" maxLength={60} list="audit-entities" value={entity} onChange={(e) => setEntity(e.target.value)} placeholder="PaymentOrder" className="h-8 w-full font-mono text-xs sm:w-48" />
            <datalist id="audit-entities">
              {ENTITY_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="audit-action" className="shrink-0 text-xs font-normal text-muted-foreground">
              الإجراء (action)
            </Label>
            <Input id="audit-action" dir="ltr" maxLength={60} value={action} onChange={(e) => setAction(e.target.value)} placeholder="PAYMENT_APPROVED" className="h-8 w-full font-mono text-xs sm:w-52" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm">
              فلترة
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEntity("")
                setAction("")
                setPage(1)
                setFilters({ entity: "", action: "" })
              }}
            >
              مسح
            </Button>
          </div>
          {data ? <p className="text-[0.8125rem] text-muted-foreground tabular-nums sm:ms-auto">{formatNumber(data.total)} حدث</p> : null}
        </form>

        <div className="p-4">
          {error ? (
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          ) : isLoading || !data ? (
            <LoadingRows />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<FileClock />}
              title={filters.entity || filters.action ? "مفيش أحداث مطابقة" : "السجل فاضي لسه"}
              description={filters.entity || filters.action ? "الفلترة بالمطابقة الكاملة — اتأكد من اسم الكيان أو الإجراء." : undefined}
              action={
                filters.entity || filters.action ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEntity("")
                      setAction("")
                      setPage(1)
                      setFilters({ entity: "", action: "" })
                    }}
                  >
                    مسح الفلاتر
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <DataTable caption="سجل التدقيق" head={["الوقت", "المنفّذ", "الكيان", "الإجراء", "التفاصيل"]} className="[&_td]:!align-top">
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(a.createdAt)}</td>
                    <td className="text-xs">
                      {a.byUser ? (
                        <>
                          <div className="font-medium text-foreground">{a.byUser.name ?? "—"}</div>
                          <div className="text-muted-foreground" dir="ltr">
                            {a.byUser.email}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-foreground">النظام</span>
                      )}
                      {a.actorRole ? (
                        <div className="text-muted-foreground" dir="ltr">
                          {a.actorRole}
                        </div>
                      ) : null}
                    </td>
                    <td className="text-xs" dir="ltr">
                      <div className="text-right font-medium text-foreground">{a.entity}</div>
                      <div className="text-right font-mono text-muted-foreground">{a.entityId}</div>
                    </td>
                    <td>
                      <StatusPill
                        tone={/REJECT|DELETE|SUSPEND|REVOKE|KILL/.test(a.action) ? "danger" : /APPROVE|GRANT|CREATED|REGISTERED/.test(a.action) ? "success" : "neutral"}
                        label={
                          <span dir="ltr" className="font-mono text-[0.6875rem]">
                            {a.action}
                          </span>
                        }
                      />
                    </td>
                    <td>
                      <JsonDetails value={a.meta} />
                    </td>
                  </tr>
                ))}
              </DataTable>
              <Pager page={data.page} pageSize={50} total={data.total} onPage={setPage} />
            </>
          )}
        </div>
      </Panel>
    </Page>
  )
}
