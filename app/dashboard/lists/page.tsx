"use client"

import { Suspense, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { Bookmark, ChevronLeft, Plus } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { EMPTY } from "@/content/copy"
import { DataTable, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, focusRing } from "@/components/kit"
import { StatementGhostLine } from "@/components/kit/statement"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { errorMessage, type SavedList } from "@/components/dashboard-app/shared"

export default function ListsPage() {
  return (
    <Suspense>
      <Lists />
    </Suspense>
  )
}

/** What a follow-up list looks like before it exists. */
function ListPreview() {
  return (
    <div>
    <p className="mb-2 text-meta text-subtle-foreground">شكلها هيبقى كده</p>
    <ul className="divide-y divide-border rounded-lg border border-dashed border-border-strong bg-card text-start">
      <StatementGhostLine label="مطاعم المعادي — متابعة" />
      <StatementGhostLine label="عيادات أسنان — اتصلت بيهم" />
    </ul>
    </div>
  )
}

function Lists() {
  const router = useRouter()
  const sp = useSearchParams()
  const { data, error, mutate } = useSWR<{ items: SavedList[] }>("/api/lists", fetcher)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)

  // "قايمة فاضية" quick action lands here with ?new=1.
  useEffect(() => {
    if (sp.get("new") === "1") {
      setOpen(true)
      router.replace("/dashboard/lists")
    }
  }, [sp, router])

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      const res = await api<{ list?: { id: string } }>("/api/lists", { body: { name: name.trim() } })
      setName("")
      setOpen(false)
      toast.success("القايمة اتعملت")
      mutate()
      if (res?.list?.id) router.push(`/dashboard/lists/${res.list.id}`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const empty = !!data && data.items.length === 0

  return (
    <Page>
      <PageHeader
        title="القوايم"
        description="العملاء اللي عايز تتابعهم من كل حملاتك، في قوايم بأسماء تختارها."
        actions={
          empty ? null : (
            <Button onClick={() => setOpen(true)}>
              <Plus aria-hidden /> قايمة جديدة
            </Button>
          )
        }
      />

      {error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      ) : !data ? (
        <LoadingRows rows={4} />
      ) : empty ? (
        <EmptyState
          icon={<Bookmark />}
          preview={<ListPreview />}
          title={EMPTY.lists.title}
          description={`${EMPTY.lists.body} من أي حملة: اختار العملاء واضغط «احفظ في قايمة».`}
          action={
            <Button size="lg" onClick={() => setOpen(true)}>
              <Plus aria-hidden /> {EMPTY.lists.cta}
            </Button>
          }
        />
      ) : (
        <Panel
          title={
            <span className="flex items-center gap-2">
              كل القوايم <span className="num text-meta font-normal text-muted-foreground">{formatNumber(data.items.length)}</span>
            </span>
          }
          className="max-md:border-0 max-md:bg-transparent max-md:shadow-none [&>div:first-child]:max-md:hidden [&>div:last-child]:max-md:p-0"
        >
          <DataTable
            caption="قوايمك"
            head={["القايمة", "العملاء", "آخر تعديل", ""]}
            rows={data.items}
            renderCard={(l) => (
              <Link href={`/dashboard/lists/${l.id}`} className={cn("flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong", focusRing)}>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                  <Bookmark className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-foreground">{l.name}</span>
                  <span className="block truncate text-meta text-muted-foreground">{l.description || `آخر تعديل ${formatDate(l.updatedAt, false)}`}</span>
                </span>
                <span className="num shrink-0 text-meta text-muted-foreground">
                  <span className="font-semibold text-foreground">{formatNumber(l.itemCount)}</span> عميل
                </span>
                <ChevronLeft className="size-4 shrink-0 text-subtle-foreground" aria-hidden />
              </Link>
            )}
          >
            {data.items.map((l) => (
              <tr key={l.id} className="cursor-pointer" onClick={() => router.push(`/dashboard/lists/${l.id}`)}>
                <td>
                  <Link href={`/dashboard/lists/${l.id}`} onClick={(e) => e.stopPropagation()} className={cn("block min-w-0 rounded-sm", focusRing)}>
                    <span className="block truncate font-semibold text-foreground hover:underline">{l.name}</span>
                    {l.description ? <span className="block truncate text-meta text-muted-foreground">{l.description}</span> : null}
                  </Link>
                </td>
                <td className="num text-foreground">
                  <span className="font-semibold">{formatNumber(l.itemCount)}</span> <span className="text-muted-foreground">عميل</span>
                </td>
                <td className="whitespace-nowrap text-meta text-muted-foreground">{formatDate(l.updatedAt, false)}</td>
                <td className="w-10 text-end">
                  <ChevronLeft className="inline size-4 text-subtle-foreground" aria-hidden />
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={create} className="space-y-4">
            <DialogHeader>
              <DialogTitle>قايمة جديدة</DialogTitle>
              <DialogDescription>هتقدر تضيف لها عملاء من أي حملة بعد كده.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="new-list">اسم القايمة</Label>
              <Input id="new-list" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="مثلًا: عملاء التجمع — متابعة" />
            </div>
            <DialogFooter className="gap-2">
              <Button type="submit" disabled={busy || !name.trim()}>
                {busy ? "لحظة…" : "اعمل القايمة"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
                رجوع
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Page>
  )
}
