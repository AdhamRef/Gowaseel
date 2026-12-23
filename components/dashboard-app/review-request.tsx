"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { Heart, Mic, Square, Star, Trash2, Upload } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage } from "@/components/dashboard-app/shared"

const MAX_SECONDS = 30
const MAX_BYTES = 2_000_000

/** Records a short voice note with MediaRecorder; falls back to a file upload. */
function VoiceNote({ value, onChange }: { value: Blob | null; onChange: (b: Blob | null) => void }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const elapsed = useRef(0)
  const rec = useRef<MediaRecorder | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const starting = useRef(false)
  const url = useMemo(() => (value ? URL.createObjectURL(value) : null), [value])
  const canRecord = typeof window !== "undefined" && "MediaRecorder" in window && !!navigator.mediaDevices?.getUserMedia

  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url])
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current)
      rec.current?.stream.getTracks().forEach((t) => t.stop())
    },
    [],
  )

  function stop() {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    if (rec.current?.state === "recording") rec.current.stop()
    setRecording(false)
  }

  async function start() {
    if (starting.current || rec.current?.state === "recording") return
    starting.current = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream)
      const chunks: Blob[] = []
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" })
        if (blob.size > MAX_BYTES) toast.error("الرسالة أطول من اللازم. سجّل رسالة أقصر.")
        else onChange(blob)
      }
      rec.current = r
      r.start()
      elapsed.current = 0
      setSeconds(0)
      setRecording(true)
      if (timer.current) clearInterval(timer.current)
      timer.current = setInterval(() => {
        elapsed.current += 1
        setSeconds(elapsed.current)
        if (elapsed.current >= MAX_SECONDS) stop()
      }, 1000)
    } catch {
      toast.error("مقدرناش نوصل للمايك. تقدر ترفع ملف صوتي بدل كده.")
    } finally {
      starting.current = false
    }
  }

  if (value && url) {
    return (
      <div className="flex items-center gap-2">
        <audio controls src={url} className="h-10 min-w-0 flex-1" />
        <Button type="button" size="icon" variant="ghost" onClick={() => onChange(null)} aria-label="امسح الرسالة الصوتية">
          <Trash2 aria-hidden />
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {canRecord ? (
        recording ? (
          <Button type="button" variant="destructive" onClick={stop}>
            <Square aria-hidden /> وقّف التسجيل ({seconds.toLocaleString("en-US")} ث)
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={() => void start()}>
            <Mic aria-hidden /> سجّل رسالة صوتية
          </Button>
        )
      ) : null}
      <label className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-accent">
        <Upload className="size-4" aria-hidden /> ارفع ملف صوتي
        <input
          type="file"
          accept="audio/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            if (f.size > MAX_BYTES) toast.error("الملف أكبر من 2 ميجا")
            else onChange(f)
          }}
        />
      </label>
    </div>
  )
}

/**
 * Shown on a finished paid campaign: asks for a rating, one sentence and an
 * optional voice note and photo. Publishing needs the customer's explicit
 * consent and an admin's approval; without consent it is private feedback.
 */
export function ReviewRequest() {
  const state = useSWR<{ eligible: boolean; reviewed: boolean }>("/api/reviews", fetcher)
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [rating, setRating] = useState(0)
  const [quote, setQuote] = useState("")
  const [name, setName] = useState("")
  const [title, setTitle] = useState("")
  const [company, setCompany] = useState("")
  const [audio, setAudio] = useState<Blob | null>(null)
  const [photo, setPhoto] = useState<File | null>(null)
  const [consent, setConsent] = useState(false)

  if (done || !state.data?.eligible || state.data.reviewed) return null

  async function submit() {
    if (!rating || quote.trim().length < 5 || name.trim().length < 2) {
      toast.error("اختار عدد النجوم واكتب اسمك وجملة على الأقل.")
      return
    }
    const form = new FormData()
    form.set("rating", String(rating))
    form.set("quote", quote.trim())
    form.set("name", name.trim())
    if (title.trim()) form.set("title", title.trim())
    if (company.trim()) form.set("company", company.trim())
    form.set("consent", consent ? "true" : "false")
    if (audio) form.set("audio", audio, "voice")
    if (photo) form.set("photo", photo)
    setBusy(true)
    try {
      await api("/api/reviews", { method: "POST", form })
      toast.success("شكرًا ليك! رأيك وصلنا.")
      setOpen(false)
      setDone(true)
      void state.mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm shadow-card sm:px-5">
        <span className="flex items-center gap-2 text-foreground">
          <Heart className="size-4 shrink-0 text-primary" aria-hidden />
          <strong className="font-semibold">رأيك يفرق معانا.</strong> قولنا تجربتك مع جوميكسو في دقيقة.
        </span>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          اكتب رأيك
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>رأيك في جوميكسو</DialogTitle>
            <DialogDescription>بياخد دقيقة. ولو حابب، سجّل رسالة صوتية قصيرة.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">تقييمك</legend>
              <div className="flex gap-1" role="radiogroup" aria-label="تقييمك من 5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} من 5`}
                    onClick={() => setRating(n)}
                    className="flex size-11 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Star className={cn("size-7", n <= rating ? "fill-warning text-warning" : "text-border-strong")} aria-hidden />
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="block text-sm font-medium">
              رأيك في جملة أو اتنين
              <Textarea value={quote} onChange={(e) => setQuote(e.target.value)} maxLength={400} rows={3} className="mt-1.5" placeholder="إيه اللي عجبك؟ وفرق معاك في إيه؟" />
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-medium sm:col-span-3">
                اسمك
                <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="mt-1.5" />
              </label>
              <label className="block text-sm font-medium sm:col-span-1">
                وظيفتك (اختياري)
                <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className="mt-1.5" />
              </label>
              <label className="block text-sm font-medium sm:col-span-2">
                اسم شغلك (اختياري)
                <Input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={80} className="mt-1.5" />
              </label>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-medium">رسالة صوتية (اختياري، لحد {MAX_SECONDS.toLocaleString("en-US")} ثانية)</p>
              <VoiceNote value={audio} onChange={setAudio} />
            </div>

            <label className="block text-sm font-medium">
              صورتك (اختياري)
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="mt-1.5"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  if (f && f.size > MAX_BYTES) {
                    toast.error("الصورة أكبر من 2 ميجا")
                    e.target.value = ""
                    return
                  }
                  setPhoto(f)
                }}
              />
            </label>

            <label className="flex items-start gap-2.5 rounded-lg bg-muted p-3 text-sm">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-primary" />
              <span>موافق إن جوميكسو ينشر رأيي وتقييمي على الموقع (الاسم والوظيفة واسم الشغل والكلام والصوت والصورة). من غير الموافقة دي، رأيك بيوصلنا إحنا بس.</span>
            </label>
          </div>

          <DialogFooter>
            <Button onClick={() => void submit()} disabled={busy}>
              {busy ? "بنبعت…" : "ابعت رأيك"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
