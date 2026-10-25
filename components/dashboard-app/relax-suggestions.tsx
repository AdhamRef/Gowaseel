"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, SlidersHorizontal } from "lucide-react"
import { api, newIdempotencyKey } from "@/lib/client/api"
import { Button } from "@/components/ui/button"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { fill, qualityCopy, type Locale } from "@/content/copy/quality"
import { errorMessage } from "./shared"

export interface RelaxSuggestion {
  key: string
  excluded: number
  request: Record<string, unknown> & { requestedCount?: number }
}

/**
 * The campaign ended short because of hard conditions. Each condition can be
 * relaxed — only after the customer confirms, and as a NEW campaign for the
 * missing count (never by quietly changing the finished one).
 */
export function RelaxSuggestions({ items, locale = "ar" }: { items: RelaxSuggestion[]; locale?: Locale }) {
  const t = qualityCopy(locale).relax
  const router = useRouter()
  const [pending, setPending] = useState<RelaxSuggestion | null>(null)
  const [busy, setBusy] = useState(false)
  const idem = useRef<string | null>(null)
  if (!items.length) return null
  const num = (n: number) => n.toLocaleString(locale === "en" ? "en-US" : "ar-EG")
  const label = (k: string) => t.keys[k] ?? k

  async function start() {
    if (!pending) return
    if (!idem.current) idem.current = newIdempotencyKey()
    setBusy(true)
    try {
      const res = await api<{ job: { id: string } }>("/api/search/jobs", { body: pending.request, idempotencyKey: idem.current })
      setPending(null)
      router.push(`/dashboard/results/${res.job.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section dir={locale === "en" ? "ltr" : "rtl"} lang={locale} aria-labelledby="relax-title" className="border-b border-[#f3dfb6] bg-[#fffdf7] px-4 py-3 text-xs leading-5 lg:px-5">
      <p id="relax-title" className="flex items-center gap-1.5 font-semibold text-[#6e4709]">
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden /> {t.title}
      </p>
      <p className="mt-0.5 text-[#7a5a1c]">{t.intro}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((s) => (
          <li key={s.key} className="flex items-center gap-2 rounded-lg border border-[#f3dfb6] bg-white px-2.5 py-1.5">
            <span className="font-semibold text-foreground">{label(s.key)}</span>
            <span className="text-muted-foreground">{fill(t.excluded, { n: num(s.excluded) })}</span>
            <Button
              size="sm"
              variant="outline"
              className="h-7"
              onClick={() => {
                idem.current = null
                setPending(s)
              }}
            >
              {t.action}
            </Button>
          </li>
        ))}
      </ul>
      <AlertDialog open={!!pending} onOpenChange={(o) => !o && !busy && setPending(null)}>
        <AlertDialogContent dir={locale === "en" ? "ltr" : "rtl"}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{pending ? fill(t.confirmBody, { n: num(pending.request.requestedCount ?? 0), label: label(pending.key) }) : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault()
                void start()
              }}
            >
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} {t.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
