"use client"

import { Suspense, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, Bookmark, Plus } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { EMPTY } from "@/content/copy"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, cardBase, focusRing } from "@/components/kit"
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
        title="القوايم المحفوظة"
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
        <ul aria-label="قوايمك" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.items.map((l) => (
            <li key={l.id}>
              <Link href={`/dashboard/lists/${l.id}`} className={cn(cardBase, "group flex h-full flex-col p-5 transition-[border-color,box-shadow] duration-[var(--dur-2)] [@media(hover:hover)]:hover:border-border-strong [@media(hover:hover)]:hover:shadow-lg", focusRing)}>
                <span className="flex items-center gap-3">
                  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                    <Bookmark className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-h3 font-bold text-foreground">{l.name}</span>
                    <span className="block truncate text-meta text-muted-foreground">{l.description || `آخر تعديل ${formatDate(l.updatedAt, false)}`}</span>
                  </span>
                </span>
                <span className="mt-auto flex items-end justify-between gap-3 pt-6">
                  <span className="flex items-baseline gap-2">
                    <span className="num text-h1 font-bold leading-none text-foreground">{formatNumber(l.itemCount)}</span>
                    <span className="text-sm text-muted-foreground">عميل</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    افتحها <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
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
