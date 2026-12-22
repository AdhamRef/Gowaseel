"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api, fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { errorMessage, type SavedList } from "./shared"

const NEW = "__new"

export function SaveToListDialog({
  open,
  onOpenChange,
  resultIds,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  resultIds: string[]
  onSaved?: () => void
}) {
  const lists = useSWR<{ items: SavedList[] }>(open ? "/api/lists" : null, fetcher)
  const [target, setTarget] = useState<string>(NEW)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function save() {
    setErr(null)
    if (target === NEW && !name.trim()) return setErr("اكتب اسم للقايمة")
    setBusy(true)
    try {
      let listId = target
      if (target === NEW) {
        const res = await api<{ list: { id: string } }>("/api/lists", { body: { name: name.trim() } })
        listId = res.list.id
      }
      const r = await api<{ added: number; ignored: number }>(`/api/lists/${listId}/items`, { body: { resultIds } })
      toast.success(`اتضاف ${formatNumber(r.added)} للقايمة${r.added < resultIds.length ? " (الباقي موجود فيها قبل كده)" : ""}`)
      lists.mutate()
      setName("")
      onOpenChange(false)
      onSaved?.()
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>احفظ في قايمة</DialogTitle>
          <DialogDescription>هتحفظ {formatNumber(resultIds.length)} عميل في قايمة متابعة واحدة.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="list-target">القايمة</Label>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger id="list-target" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NEW}>+ قايمة جديدة</SelectItem>
                {lists.data?.items.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name} ({formatNumber(l.itemCount)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {lists.error ? <p className="text-xs text-destructive">مقدرناش نحمّل قوايمك: {errorMessage(lists.error)}</p> : null}
          </div>
          {target === NEW ? (
            <div className="space-y-1.5">
              <Label htmlFor="list-name">اسم القايمة الجديدة</Label>
              <Input id="list-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="مثلًا: مطاعم المعادي — متابعة" />
            </div>
          ) : null}
          {err ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {err}
            </p>
          ) : null}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            رجوع
          </Button>
          <Button onClick={save} disabled={busy || resultIds.length === 0}>
            {busy ? "بنحفظ..." : "احفظ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
