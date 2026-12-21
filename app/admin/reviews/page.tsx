"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { Check, RotateCcw, Star, X } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill, type Tone } from "@/components/kit"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage, useBusy } from "@/components/admin-app/shared"

type Status = "PENDING" | "APPROVED" | "REJECTED" | "PRIVATE"

interface Review {
  id: string
  rating: number
  quote: string
  name: string
  title: string | null
  company: string | null
  photoUrl: string | null
  audioUrl: string | null
  transcript: string | null
  consentPublish: boolean
  status: Status
  createdAt: string
}

const STATUS: Record<Status, { label: string; tone: Tone }> = {
  PENDING: { label: "مستني مراجعة", tone: "warning" },
  APPROVED: { label: "منشور", tone: "success" },
  REJECTED: { label: "مرفوض", tone: "danger" },
  PRIVATE: { label: "خاص (من غير موافقة نشر)", tone: "neutral" },
}

function ReviewItem({ r, busy, onSet }: { r: Review; busy: boolean; onSet: (r: Review, status: Status, transcript: string | null) => void }) {
  const [transcript, setTranscript] = useState(r.transcript ?? "")
  const needsTranscript = !!r.audioUrl && !transcript.trim()
  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
        <StatusPill label={STATUS[r.status].label} tone={STATUS[r.status].tone} />
        <span className="flex items-center gap-0.5 text-amber-400" aria-label={`${r.rating} من 5`}>
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className={i < r.rating ? "h-3.5 w-3.5 fill-current" : "h-3.5 w-3.5 opacity-30"} aria-hidden />
          ))}
        </span>
        <span className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</span>
        {r.consentPublish ? <StatusPill label="وافق على النشر" tone="info" /> : null}
      </div>
      <div className="flex items-start gap-3">
        {r.photoUrl ? <img src={r.photoUrl} alt={r.name} className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-border" /> : null}
        <div className="min-w-0">
          <p className="font-medium text-foreground">
            {r.name}
            {r.title || r.company ? <span className="text-muted-foreground"> · {[r.title, r.company].filter(Boolean).join(" · ")}</span> : null}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[0.875rem] leading-7 text-foreground">«{r.quote}»</p>
        </div>
      </div>
      {r.audioUrl ? (
        <div className="space-y-2">
          <audio controls preload="none" src={r.audioUrl} className="h-10 w-full max-w-md" />
          <label className="block text-xs font-medium text-muted-foreground">
            نص الرسالة الصوتية (لازم قبل النشر)
            <Textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} rows={2} className="mt-1" />
          </label>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {r.status !== "APPROVED" && r.consentPublish ? (
          <Button size="sm" onClick={() => onSet(r, "APPROVED", transcript.trim() || null)} disabled={busy || needsTranscript}>
            <Check aria-hidden /> انشر على الموقع
          </Button>
        ) : null}
        {r.status !== "REJECTED" && r.status !== "PRIVATE" ? (
          <Button size="sm" variant="outline" onClick={() => onSet(r, "REJECTED", transcript.trim() || null)} disabled={busy}>
            <X aria-hidden /> ارفض
          </Button>
        ) : null}
        {(r.status === "APPROVED" || r.status === "REJECTED") && r.consentPublish ? (
          <Button size="sm" variant="ghost" onClick={() => onSet(r, "PENDING", transcript.trim() || null)} disabled={busy}>
            <RotateCcw aria-hidden /> رجّعه للمراجعة
          </Button>
        ) : null}
      </div>
    </li>
  )
}

/**
 * Customer reviews left in the app after a paid campaign. Only approved reviews
 * with the customer's consent appear on the landing page.
 */
export default function AdminReviewsPage() {
  const [status, setStatus] = useState<Status>("PENDING")
  const list = useSWR<{ items: Review[] }>(`/api/admin/reviews?status=${status}`, fetcher)
  const { busy, run } = useBusy()

  async function setReview(r: Review, next: Status, transcript: string | null) {
    await run(async () => {
      try {
        await api("/api/admin/reviews", { method: "PATCH", body: { id: r.id, status: next, transcript } })
        toast.success(next === "APPROVED" ? "اتنشر على الصفحة الرئيسية" : next === "REJECTED" ? "اترفض" : "رجع للمراجعة")
        await list.mutate()
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })
  }

  return (
    <Page>
      <PageHeader
        title="تقييمات العملاء"
        icon={<Star />}
        hue="amber"
        description="العملاء اللي دفعوا واستلموا حملة يقدروا يكتبوا رأيهم. مفيش حاجة بتظهر على الموقع غير اللي العميل وافق على نشره وإنت نشرته."
      />
      <Panel
        title="التقييمات"
        actions={
          <SegmentedTabs
            label="حالة التقييم"
            value={status}
            onChange={setStatus}
            options={[
              { value: "PENDING", label: "مستني مراجعة" },
              { value: "APPROVED", label: "منشور" },
              { value: "REJECTED", label: "مرفوض" },
              { value: "PRIVATE", label: "خاص" },
            ]}
          />
        }
        padded={!list.data || !!list.error}
      >
        {list.error ? (
          <ErrorState message={errorMessage(list.error)} onRetry={() => list.mutate()} />
        ) : !list.data ? (
          <LoadingRows rows={3} />
        ) : list.data.items.length === 0 ? (
          <EmptyState icon={<Star />} title="مفيش تقييمات هنا" description="أول ما عميل يستلم حملة مدفوعة ويكتب رأيه، هيظهر هنا." />
        ) : (
          <ul className="divide-y divide-border">
            {list.data.items.map((r) => (
              <ReviewItem key={`${r.id}-${r.status}`} r={r} busy={busy} onSet={(x, s, t) => void setReview(x, s, t)} />
            ))}
          </ul>
        )}
      </Panel>
    </Page>
  )
}
