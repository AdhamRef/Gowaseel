"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { Bookmark, MoreHorizontal, Pencil, Trash2, X } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, StatusPill, Workspace } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ConfirmDialog, errorMessage, type Paged, type ResultRow } from "@/components/dashboard-app/shared"
import { RecordSheet, ResultsTable } from "@/components/dashboard-app/results-table"
import { ExportMenu } from "@/components/dashboard-app/export-buttons"
import { GridLoading, GridPager } from "@/components/dashboard-app/table-chrome"
import { WorkspaceHeader, WorkspaceToolbar } from "@/components/dashboard-app/workspace"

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
      toast.success("الاسم اتغير")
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
      toast.success("القائمة اتمسحت")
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
      toast.success(`اتشال ${formatNumber(r.removed)} شركة من القائمة`)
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

  const name = data?.list.name ?? "القائمة"
  const isDemo = !!data?.items.some((r) => r.isDemo)

  return (
    <Workspace className="h-[calc(100dvh-3rem)] min-h-0 lg:h-dvh">
      <WorkspaceHeader
        icon={<Bookmark />}
        hue="emerald"
        crumbs={[{ label: "القوائم", href: "/dashboard/lists" }, { label: name }]}
        actions={
          <>
            <ExportMenu endpoint={`/api/lists/${id}/export`} disabled={!data || data.total === 0} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="w-8 px-0" aria-label="إجراءات القائمة" disabled={!data}>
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
                  <Trash2 /> امسح القائمة
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {isDemo ? (
        <p className="border-b border-orange-500/25 bg-orange-500/[0.07] px-4 py-2 text-xs leading-5 text-orange-100 lg:px-5">
          <strong className="font-semibold">وضع تجريبي:</strong> بعض الشركات بيانات وهمية للتجربة فقط — مش حقيقية والأرقام مش للاتصال.
        </p>
      ) : null}

      <WorkspaceToolbar>
        {data?.list.description ? <p className="truncate text-xs text-muted-foreground">{data.list.description}</p> : <p className="text-xs text-muted-foreground">شركات محفوظة من حملات مختلفة</p>}
        <div className="mr-auto flex items-center gap-2 text-xs text-muted-foreground">
          {selected.size ? (
            <>
              <span className="tabular-nums">{formatNumber(selected.size)} مختار</span>
              <Button variant="outline" size="sm" onClick={() => setRemoveOpen(true)}>
                <X aria-hidden /> شيل من القائمة
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                الغي الاختيار
              </Button>
            </>
          ) : null}
        </div>
      </WorkspaceToolbar>

      <div className={`relative min-h-0 flex-1 overflow-auto bg-card ${data?.items.length ? "bg-[linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[length:100%_36px]" : ""}`}>
        {error ? (
          <div className="p-4">
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          </div>
        ) : isLoading && !data ? (
          <GridLoading />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            icon={<Bookmark />}
            title="القائمة فاضية"
            description="افتح أي حملة، اختار الشركات واضغط «حفظ في قائمة»."
            action={
              <Button asChild variant="outline">
                <Link href="/dashboard/jobs">افتح الحملات</Link>
              </Button>
            }
          />
        ) : (
          <ResultsTable
            rows={data.items}
            caption={`شركات قائمة ${name}`}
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
            statusLabel="الوصول"
          />
        )}
      </div>

      <GridPager page={data?.page ?? page} pageSize={data?.pageSize ?? PAGE_SIZE} total={data?.total ?? 0} onPage={setPage} />

      <RecordSheet row={openRow} onOpenChange={(o) => !o && setOpenRow(null)} />

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>غيّر اسم القائمة</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="rename">الاسم</Label>
            <Input id="rename" value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRenameOpen(false)} disabled={busy}>
              رجوع
            </Button>
            <Button onClick={rename} disabled={busy || !newName.trim()}>
              احفظ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="تمسح القائمة؟"
        description="القائمة هتتمسح نهائيًا. الشركات نفسها هتفضل موجودة في حملاتها ومش هيرجع عنها كريدت."
        confirmLabel="امسح"
        destructive
        busy={busy}
        onConfirm={del}
      />
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="تشيل الشركات المختارة؟"
        description={`هيتشال ${formatNumber(selected.size)} شركة من القائمة دي بس.`}
        confirmLabel="شيل"
        busy={busy}
        onConfirm={removeSelected}
      />
    </Workspace>
  )
}
