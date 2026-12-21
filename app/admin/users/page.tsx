"use client"

import Link from "next/link"
import { useState } from "react"
import useSWR from "swr"
import { Search, Users } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { DataTable, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { errorMessage, initialsOf, Pager } from "@/components/admin-app/shared"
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

const end = (s: string) => <span className="block text-end">{s}</span>

export default function AdminUsersPage() {
  const [input, setInput] = useState("")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(1)
  const qs = new URLSearchParams()
  if (q) qs.set("q", q)
  if (page > 1) qs.set("page", String(page))
  const { data, error, isLoading, mutate } = useSWR<{ total: number; page: number; items: UserRow[] }>(`/api/admin/users?${qs.toString()}`, fetcher)

  return (
    <Page>
      <PageHeader title="المستخدمين والدعم" icon={<Users />} hue="blue" description="ابحث بالاسم أو الإيميل، وافتح الحساب لمراجعة المحفظة والطلبات." />

      <Panel padded={false}>
        <form
          className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setQ(input.trim())
          }}
        >
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Label htmlFor="user-search" className="sr-only">
              بحث
            </Label>
            <div className="relative flex-1 sm:w-72 sm:flex-none">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input id="user-search" value={input} maxLength={80} onChange={(e) => setInput(e.target.value)} placeholder="الاسم أو الإيميل" className="h-8 pr-8 text-[0.8125rem]" />
            </div>
            <Button type="submit" variant="outline" size="sm">
              بحث
            </Button>
          </div>
          {data ? <p className="text-[0.8125rem] text-muted-foreground tabular-nums">{formatNumber(data.total)} مستخدم</p> : null}
        </form>

        <div className="p-4">
          {error ? (
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          ) : isLoading || !data ? (
            <LoadingRows />
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<Users />}
              title={q ? "مفيش مستخدمين مطابقين" : "مفيش مستخدمين لسه"}
              description={q ? `مفيش نتايج لـ «${q}». جرّب جزء من الاسم أو الإيميل.` : undefined}
              action={
                q ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setInput("")
                      setQ("")
                      setPage(1)
                    }}
                  >
                    مسح البحث
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <DataTable caption="المستخدمين" head={["المستخدم", "الدور", "الحالة", end("رصيد متاح"), end("محجوز"), "مسجّل من"]}>
                {data.items.map((u) => {
                  const st = ACCOUNT_STATUS[u.accountStatus ?? "ACTIVE"] ?? ACCOUNT_STATUS.ACTIVE
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cta/15 text-[0.6875rem] font-semibold text-link ring-1 ring-cta/25">
                            {initialsOf(u.name, u.email)}
                          </span>
                          <div className="min-w-0">
                            <Link href={`/admin/users/${u.id}`} className="font-medium text-foreground hover:underline">
                              {u.name || "بدون اسم"}
                            </Link>
                            <div className="truncate text-xs text-muted-foreground" dir="ltr">
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-muted-foreground">{ROLE_LABELS[u.role] ?? u.role}</td>
                      <td>
                        <StatusPill label={st.label} tone={st.tone} />
                      </td>
                      <td className="text-end font-medium tabular-nums text-foreground">{formatNumber(u.wallet?.availableCredits ?? 0)}</td>
                      <td className="text-end tabular-nums text-muted-foreground">{formatNumber(u.wallet?.reservedCredits ?? 0)}</td>
                      <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(u.createdAt, false)}</td>
                    </tr>
                  )
                })}
              </DataTable>
              <Pager page={data.page} pageSize={25} total={data.total} onPage={setPage} />
            </>
          )}
        </div>
      </Panel>
    </Page>
  )
}
