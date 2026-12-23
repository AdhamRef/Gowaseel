"use client"

import { useState } from "react"
import useSWR from "swr"
import { FileClock } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { errorMessage, JsonDetails, Pager } from "@/components/admin-app/shared"
import { RecordTable, RowLink } from "@/components/admin-app/table-helpers"
import { ROLE_LABELS } from "@/components/admin-app/labels"
import { AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS, auditActionLabel, auditEntityLabel, auditHref, auditTone } from "@/components/admin-app/audit-labels"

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

const byLabel = (o: Record<string, string>) => Object.entries(o).sort((a, b) => a[1].localeCompare(b[1], "ar"))
const ENTITIES = byLabel(AUDIT_ENTITY_LABELS)
const ACTIONS = byLabel(AUDIT_ACTION_LABELS)

export default function AdminAuditPage() {
  const [entity, setEntity] = useState("")
  const [action, setAction] = useState("")
  const [page, setPage] = useState(1)
  const pick = (set: (v: string) => void) => (v: string) => {
    setPage(1)
    set(v === "ALL" ? "" : v)
  }
  const clear = () => {
    setPage(1)
    setEntity("")
    setAction("")
  }

  const qs = new URLSearchParams()
  if (entity) qs.set("entity", entity)
  if (action) qs.set("action", action)
  if (page > 1) qs.set("page", String(page))
  const { data, error, mutate } = useSWR<{ total: number; page: number; items: AuditItem[] }>(`/api/admin/audit?${qs.toString()}`, fetcher)

  return (
    <Page>
      <PageHeader title="سجل التغييرات" description="كل إجراء حساس بيتسجّل هنا: مين عمله، وامتى، وعلى إيه." />

      <Panel padded={false}>
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-6">
          <Select value={entity || "ALL"} onValueChange={pick(setEntity)}>
            <SelectTrigger aria-label="على إيه" className="w-full sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">كل السجلات</SelectItem>
              {ENTITIES.map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={action || "ALL"} onValueChange={pick(setAction)}>
            <SelectTrigger aria-label="الإجراء" className="w-full sm:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">كل الإجراءات</SelectItem>
              {ACTIONS.map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {data ? <p className="num text-sm text-muted-foreground sm:ms-auto">{formatNumber(data.total)} حدث</p> : null}
        </div>

        <div className="p-5 sm:p-6">
          {error ? (
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          ) : !data ? (
            <LoadingRows />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<FileClock />}
              title={entity || action ? "مفيش أحداث بالاختيار ده" : "السجل فاضي لسه"}
              action={
                entity || action ? (
                  <Button variant="outline" onClick={clear}>
                    امسح الفلاتر
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <RecordTable
                caption="سجل التغييرات"
                rows={data.items}
                rowKey={(a) => a.id}
                columns={[
                  {
                    head: "مين",
                    card: "title",
                    cell: (a) => (
                      <>
                        <div className="font-medium text-foreground">{a.byUser?.name || a.byUser?.email || "النظام"}</div>
                        {a.actorRole && ROLE_LABELS[a.actorRole] ? <div className="text-meta font-normal text-muted-foreground">{ROLE_LABELS[a.actorRole]}</div> : null}
                      </>
                    ),
                  },
                  { head: "عمل إيه", card: "aside", cell: (a) => <StatusPill tone={auditTone(a.action)} label={auditActionLabel(a.action)} /> },
                  {
                    head: "على",
                    cell: (a) => {
                      const href = auditHref(a.entity, a.entityId)
                      return href ? <RowLink href={href}>{auditEntityLabel(a.entity)}</RowLink> : auditEntityLabel(a.entity)
                    },
                  },
                  { head: "الوقت", cell: (a) => <span className="whitespace-nowrap text-meta text-muted-foreground">{formatDate(a.createdAt)}</span> },
                  { head: "التفاصيل", cell: (a) => <JsonDetails value={a.meta} summary="افتح" /> },
                ]}
              />
              <Pager page={data.page} pageSize={50} total={data.total} onPage={setPage} />
            </>
          )}
        </div>
      </Panel>
    </Page>
  )
}
