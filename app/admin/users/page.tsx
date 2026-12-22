"use client"

import { useState } from "react"
import useSWR from "swr"
import { Users } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { errorMessage, initialsOf, Pager } from "@/components/admin-app/shared"
import { RecordTable, RowLink, SearchField } from "@/components/admin-app/table-helpers"
import { ACCOUNT_STATUS, ROLE_LABELS } from "@/components/admin-app/labels"

interface UserRow {
  id: string
  name: string | null
  email: string
  role: string
  accountStatus: string | null
  createdAt: string
  wallet: { availableCredits: number; reservedCredits: number } | null
}

const statusOf = (u: UserRow) => ACCOUNT_STATUS[u.accountStatus ?? "ACTIVE"] ?? ACCOUNT_STATUS.ACTIVE

export default function AdminUsersPage() {
  const [q, setQ] = useState("")
  const [page, setPage] = useState(1)
  const search = (v: string) => {
    setPage(1)
    setQ(v)
  }
  const qs = new URLSearchParams()
  if (q) qs.set("q", q)
  if (page > 1) qs.set("page", String(page))
  const { data, error, mutate } = useSWR<{ total: number; page: number; items: UserRow[] }>(`/api/admin/users?${qs.toString()}`, fetcher)

  return (
    <Page>
      <PageHeader title="المستخدمين والدعم" description="افتح أي حساب تشوف رصيده وطلباته وتعدّلهم." />

      <Panel padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <SearchField label="بحث في المستخدمين" placeholder="الاسم أو الإيميل" value={q} onSearch={search} />
          {data ? <p className="num text-sm text-muted-foreground">{formatNumber(data.total)} مستخدم</p> : null}
        </div>

        <div className="p-5 sm:p-6">
          {error ? (
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          ) : !data ? (
            <LoadingRows />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title={q ? `مفيش نتايج لـ «${q}»` : "مفيش مستخدمين لسه"}
              description={q ? "جرّب جزء من الاسم أو الإيميل." : undefined}
              action={
                q ? (
                  <Button variant="outline" onClick={() => search("")}>
                    امسح البحث
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <RecordTable
                caption="المستخدمين"
                rows={data.items}
                rowKey={(u) => u.id}
                columns={[
                  {
                    head: "المستخدم",
                    card: "title",
                    cell: (u) => (
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                          {initialsOf(u.name, u.email)}
                        </span>
                        <div className="min-w-0">
                          <RowLink href={`/admin/users/${u.id}`}>{u.name || "من غير اسم"}</RowLink>
                          <div dir="ltr" className="break-all text-end text-meta font-normal text-muted-foreground">{u.email}</div>
                        </div>
                      </div>
                    ),
                  },
                  { head: "الدور", card: "hide", cell: (u) => ROLE_LABELS[u.role] ?? "دور تاني" },
                  { head: "الحالة", card: "aside", cell: (u) => <StatusPill {...statusOf(u)} /> },
                  { head: "رصيد متاح", end: true, cell: (u) => <span className="num font-semibold text-foreground">{formatNumber(u.wallet?.availableCredits ?? 0)}</span> },
                  { head: "محجوز", card: "hide", end: true, cell: (u) => <span className="num text-muted-foreground">{formatNumber(u.wallet?.reservedCredits ?? 0)}</span> },
                  { head: "مسجّل من", cell: (u) => <span className="whitespace-nowrap text-meta text-muted-foreground">{formatDate(u.createdAt, false)}</span> },
                ]}
              />
              <Pager page={data.page} pageSize={25} total={data.total} onPage={setPage} />
            </>
          )}
        </div>
      </Panel>
    </Page>
  )
}
