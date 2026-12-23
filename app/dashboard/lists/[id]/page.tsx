"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { Bookmark, MoreHorizontal, Pencil, Trash2, X } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { Callout, EmptyState, ErrorState, Page, PageHeader, StatusPill } from "@/components/kit"
import { ActionBar } from "@/components/kit/action-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ConfirmDialog, errorMessage, type Paged, type ResultRow } from "@/components/dashboard-app/shared"
import { RecordSheet, ResultsTable } from "@/components/dashboard-app/results-table"
import { ResultCard } from "@/components/dashboard-app/result-card"
import { ExportExcelButton, ExportMenu } from "@/components/dashboard-app/export-buttons"
import { GridLoading, GridPager } from "@/components/dashboard-app/table-chrome"

interface ListResponse extends Paged<ResultRow> {
  list: { id: string; name: string; description: string | null; createdAt: string }
}

const PAGE_SIZE = 50

export default function ListDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [page, setPage] = useState(1)
  const { data, error, mutate, isLoading } = useSWR<ListResponse>(`/api/lists/${id}?page=${page}&pageSize=${PAGE_SIZE}`, fetcher, { keepPreviousData: true })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [openRow, setOpenRow] = useState<ResultRow | null>(null)
  const [renameOpen, setRenameOpen] = useState(false)
  const [newName, setNewName] = useState("")
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function rename() {
    if (!newName.trim()) return
    setBusy(true)
    try {
      await api(`/api/lists/${id}`, { method: "PATCH", body: { name: newName.trim() } })
      toast.success("الاسم اتغيّر")
      setRenameOpen(false)
      mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function del() {
    setBusy(true)
    try {
      await api(`/api/lists/${id}`, { method: "DELETE" })
      toast.success("القايمة اتمسحت")
      router.push("/dashboard/lists")
    } catch (e) {
      toast.error(errorMessage(e))
      setBusy(false)
    }
  }

  async function removeSelected() {
    setBusy(true)
    try {
      const r = await api<{ removed: number }>(`/api/lists/${id}/items`, { method: "DELETE", body: { resultIds: [...selected] } })
      toast.success(`اتشال ${formatNumber(r.removed)} عميل من القايمة`)
      setSelected(new Set())
      setRemoveOpen(false)
      mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  function toggle(rid: string) {
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(rid)) n.delete(rid)
      else n.add(rid)
      return n
    })
  }

  const name = data?.list.name ?? "القايمة"
  const isDemo = !!data?.items.some((r) => r.isDemo)
  const hasRows = !!data && data.items.length > 0
  const exportEndpoint = `/api/lists/${id}/export`

  return (
    <Page className="pb-32 md:pb-16">
      <PageHeader
        back={{ href: "/dashboard/lists", label: "القوايم المحفوظة" }}
        title={name}
        description={data ? data.list.description || `${formatNumber(data.total)} عميل من حملات مختلفة` : undefined}
        actions={
          <>
            <span className="hidden md:contents">
              <ExportMenu endpoint={exportEndpoint} disabled={!data || data.total === 0} />
            </span>
            {selected.size ? (
              <Button variant="outline" size="sm" onClick={() => setRemoveOpen(true)}>
                <X aria-hidden /> شيل {formatNumber(selected.size)} من القايمة
              </Button>
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="إجراءات القايمة" disabled={!data}>
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onSelect={() => {
                    setNewName(name)
                    setRenameOpen(true)
                  }}
                >
                  <Pencil /> غيّر الاسم
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                  <Trash2 /> امسح القايمة
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {isDemo ? (
        <Callout tone="demo" title="وضع تجريبي">
          بعض العملاء بيانات وهمية للتجربة بس — مش حقيقيين والأرقام مش للاتصال.
        </Callout>
      ) : null}

      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : isLoading && !data ? (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <GridLoading />
        </div>
      ) : !hasRows ? (
        <EmptyState
          icon={<Bookmark />}
          preview
          title="القايمة فاضية"
          description="افتح أي حملة، اختار العملاء واضغط «احفظ في قايمة»."
          action={
            <Button asChild size="lg">
              <Link href="/dashboard/jobs">افتح حملاتك</Link>
            </Button>
          }
        />
      ) : (
        <section aria-label={`عملاء قايمة ${name}`} className="md:overflow-hidden md:rounded-2xl md:border md:bg-card md:shadow-card">
          <ul className="grid gap-3 md:hidden">
            {data.items.map((r, i) => (
              <li key={r.resultId}>
                <ResultCard row={r} index={(data.page - 1) * data.pageSize + i + 1} onOpen={setOpenRow} onStatusChanged={() => void mutate()} selected={selected.has(r.resultId)} onToggle={toggle} />
              </li>
            ))}
          </ul>
          <div className="relative hidden max-h-[calc(100dvh-13rem)] min-h-[16rem] overflow-auto md:block">
            <ResultsTable
              rows={data.items}
              caption={`عملاء قايمة ${name}`}
              startIndex={(data.page - 1) * data.pageSize}
              selected={selected}
              onToggle={toggle}
              onToggleAll={(checked) =>
                setSelected((s) => {
                  const n = new Set(s)
                  for (const r of data.items) {
                    if (checked) n.add(r.resultId)
                    else n.delete(r.resultId)
                  }
                  return n
                })
              }
              onOpen={setOpenRow}
              renderStatus={(r) => (r.visibility === "PREVIEW" ? <StatusPill label="معاينة" tone="warning" /> : <StatusPill label="مفتوح" tone="success" />)}
              statusLabel="البيانات"
            />
          </div>
          <div className="max-md:mt-3 max-md:overflow-hidden max-md:rounded-2xl max-md:border">
            <GridPager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
          </div>
        </section>
      )}

      {hasRows ? (
        <ActionBar label="القايمة" value={`${formatNumber(data!.total)} عميل`}>
          <ExportExcelButton endpoint={exportEndpoint} size="lg" />
        </ActionBar>
      ) : null}

      <RecordSheet row={openRow} onOpenChange={(o) => !o && setOpenRow(null)} onStatusChanged={() => void mutate()} />

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>غيّر اسم القايمة</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="rename">الاسم</Label>
            <Input id="rename" value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button onClick={rename} disabled={busy || !newName.trim()}>
              احفظ
            </Button>
            <Button variant="outline" onClick={() => setRenameOpen(false)} disabled={busy}>
              رجوع
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="تمسح القايمة؟"
        description="القايمة هتتمسح نهائيًا. العملاء نفسهم هيفضلوا موجودين في حملاتهم، ومفيش رصيد هيرجع عنهم."
        confirmLabel="امسح"
        destructive
        busy={busy}
        onConfirm={del}
      />
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="تشيل العملاء المختارين؟"
        description={`هيتشال ${formatNumber(selected.size)} عميل من القايمة دي بس.`}
        confirmLabel="شيل"
        busy={busy}
        onConfirm={removeSelected}
      />
    </Page>
  )
}
