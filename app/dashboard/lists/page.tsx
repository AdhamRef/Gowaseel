"use client"

import { Suspense, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { Bookmark, ChevronLeft, Plus } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { EmptyState, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, focusRing } from "@/components/kit"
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

function Lists() {
  const router = useRouter()
  const sp = useSearchParams()
  const { data, error, mutate } = useSWR<{ items: SavedList[] }>("/api/lists", fetcher)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)

  // "+ جديد → قائمة فاضية" lands here with ?new=1.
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
      toast.success("القائمة اتعملت")
      mutate()
      if (res?.list?.id) router.push(`/dashboard/lists/${res.list.id}`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <PageHeader
        title="القوائم"
        icon={<Bookmark />}
        hue="emerald"
        description="جمّع الشركات المهمة من أي حملة في قائمة واحدة — للمتابعة أو التصدير."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus aria-hidden /> قائمة جديدة
          </Button>
        }
      />

      <Panel padded={false} title={<span className="flex items-center gap-2">كل القوائم {data ? <span className="text-xs font-normal text-muted-foreground tabular-nums">{formatNumber(data.items.length)}</span> : null}</span>}>
        {error ? (
          <div className="p-4">
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          </div>
        ) : !data ? (
          <div className="p-4">
            <LoadingRows rows={4} />
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<Bookmark />}
            title="مفيش قوائم لسه"
            description="افتح أي حملة، اختار الشركات اللي تهمك واضغط «حفظ في قائمة» — أو اعمل قائمة فاضية دلوقتي."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setOpen(true)}>قائمة جديدة</Button>
                <Button asChild variant="outline">
                  <Link href="/dashboard/jobs">افتح الحملات</Link>
                </Button>
              </div>
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {data.items.map((l) => (
              <li key={l.id}>
                <Link href={`/dashboard/lists/${l.id}`} className={cn("group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.04]", focusRing)}>
                  <HueDot hue="emerald" icon={<Bookmark />} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-medium text-foreground group-hover:underline">{l.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.description || `آخر تعديل ${formatDate(l.updatedAt, false)}`}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium text-foreground">{formatNumber(l.itemCount)}</span> شركة
                  </span>
                  <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={create} className="space-y-4">
            <DialogHeader>
              <DialogTitle>قائمة جديدة</DialogTitle>
              <DialogDescription>هتقدر تضيف لها شركات من أي حملة بعد كده.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="new-list">اسم القائمة</Label>
              <Input id="new-list" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="مثلًا: عملاء التجمع — متابعة" />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
                رجوع
              </Button>
              <Button type="submit" disabled={busy || !name.trim()}>
                {busy ? "لحظة..." : "اعمل القائمة"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Page>
  )
}
