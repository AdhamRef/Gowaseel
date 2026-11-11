"use client"

import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, CheckCircle2, ImageUp, LifeBuoy, Loader2, Receipt, Target } from "lucide-react"
import { PAYMENT } from "@/content/copy"
import { readReturnTo } from "@/server/campaigns/resume"
import { claimOnce, pixel } from "@/lib/client/track"
import { purchaseEventId } from "@/server/analytics/events"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber, ORDER_STATUS } from "@/lib/client/format"
import { Callout, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, Steps, StatusPill, type Tone } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ConfirmDialog, CopyButton, RailList, errorMessage } from "./shared"

interface Order {
  id: string
  reference: string
  kind: "CREDITS" | "COURSE"
  gateway?: "PAYMOB" | "VODAFONE_CASH"
  item: { name?: string; title?: string; credits?: number; includedCredits?: number; returnTo?: unknown } | null
  amountMinor: number
  currency?: string
  creditsQuantity: number | null
  aiInsightsQuantity?: number
  deepResearchQuantity?: number
  includedCourseCredits: number | null
  status: string
  statusLabel: string
  destinationNumber: string | null
  recipientName: string | null
  instructions: string | null
  expiresAt: string
  rejectionReason: string | null
  infoRequest: string | null
  canSubmitProof: boolean
  createdAt: string
  approvedAt: string | null
  submissions: { id: string; version: number; status: string; submittedAt: string; customerReference: string | null; rejectionReason: string | null }[]
}

const SHOW_TRANSFER = ["AWAITING_TRANSFER", "NEEDS_INFO", "REJECTED"]
const SUB_STATUS: Record<string, string> = {
  PENDING: "تحت المراجعة",
  PENDING_REVIEW: "تحت المراجعة",
  APPROVED: "اتقبل",
  REJECTED: "اترفض",
  NEEDS_INFO: "محتاج معلومات",
  SUPERSEDED: "اتبدل بنسخة أحدث",
}
const ACCEPT = "image/jpeg,image/png,image/webp"

export function OrderDetail({ orderId }: { orderId: string }) {
  const { data, error, mutate } = useSWR<{ order: Order }>(`/api/payments/${orderId}`, fetcher, {
    // Card orders: the gateway's callback flips the status — poll while we wait for it.
    refreshInterval: (d) => (d?.order.status === "PENDING_REVIEW" ? 15000 : d?.order.gateway === "PAYMOB" && d.order.status === "AWAITING_TRANSFER" ? 4000 : 0),
  })
  const [justSubmitted, setJustSubmitted] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  // Meta Purchase (browser side) — only once an admin APPROVED the order; same event id as the
  // server CAPI call so Meta counts it once. Never on proof upload.
  const approvedOrder = data?.order.status === "APPROVED" ? data.order : null
  useEffect(() => {
    if (!approvedOrder) return
    let first = true
    try {
      first = claimOnce(window.localStorage, purchaseEventId(approvedOrder.id))
    } catch {
      first = true
    }
    if (first) pixel("Purchase", { value: approvedOrder.amountMinor / 100, currency: approvedOrder.currency ?? "EGP" }, purchaseEventId(approvedOrder.id))
  }, [approvedOrder])

  if (error) return <Page><ErrorState message={errorMessage(error)} onRetry={() => mutate()} /></Page>
  if (!data) return <Page><LoadingRows rows={6} /></Page>
  const o = data.order
  const st = ORDER_STATUS[o.status] ?? { label: o.statusLabel ?? o.status, tone: "neutral" as const }
  const itemName = o.item?.name ?? o.item?.title ?? (o.kind === "COURSE" ? "الكورس" : "باقة")
  const resume = readReturnTo(o.item)
  const S = PAYMENT.status

  async function cancel() {
    setCancelling(true)
    try {
      await api(`/api/payments/${orderId}/cancel`, { method: "POST" })
      toast.success("الطلب اتلغى")
      setCancelOpen(false)
      mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setCancelling(false)
    }
  }

  const stepIndex =
    o.status === "APPROVED" ? 4 : o.status === "PENDING_REVIEW" ? 3 : o.status === "NEEDS_INFO" || o.status === "REJECTED" ? 2 : 1
  const closed = o.status === "EXPIRED" || o.status === "CANCELLED"

  return (
    <Page>
      <PageHeader
        icon={<Receipt />}
        hue="amber"
        back={{ href: "/dashboard/credits#orders", label: "رصيدك والباقات" }}
        eyebrow={<span dir="ltr" className="font-mono">{o.reference}</span>}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="min-w-0">{itemName}</span>
            <StatusPill label={st.label} tone={st.tone} dot />
          </span>
        }
        description={resume ? `${PAYMENT.forCampaign(resume.label)} · فودافون كاش` : `اتعمل ${formatDate(o.createdAt)} · فودافون كاش`}
        actions={
          <>
            {o.status === "AWAITING_TRANSFER" ? (
              <Button variant="outline" className="text-[#b4213f] hover:text-[#9b1b3a]" onClick={() => setCancelOpen(true)}>
                إلغاء الطلب
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href="/contact?topic=SUPPORT">
                <LifeBuoy aria-hidden /> الدعم
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-5">
          {o.gateway === "PAYMOB" && o.status === "AWAITING_TRANSFER" ? (
            <div role="status" aria-live="polite" className="rounded-xl border border-border bg-white p-5">
              <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-cta motion-reduce:animate-none" aria-hidden /> {PAYMENT.card.waitingTitle}
              </h2>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">{PAYMENT.card.waitingBody}</p>
              <Button
                className="mt-4"
                onClick={async () => {
                  try {
                    const r = await api<{ redirectUrl: string }>("/api/checkout/paymob", { body: { orderId: o.id } })
                    window.location.assign(r.redirectUrl)
                  } catch (e) {
                    toast.error(errorMessage(e))
                  }
                }}
              >
                {PAYMENT.card.resume}
              </Button>
            </div>
          ) : o.status === "AWAITING_TRANSFER" ? (
            <div className="rounded-xl border border-border bg-white p-5">
              <h2 className="text-xl font-bold text-foreground">{PAYMENT.headline}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{S.AWAITING_TRANSFER.body}</p>
              {resume ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-foreground">
                  <Target className="h-4 w-4 shrink-0 text-[#0A6B66]" aria-hidden /> {PAYMENT.forCampaign(resume.label)} — {PAYMENT.afterApproval}
                </p>
              ) : null}
            </div>
          ) : null}

          {!closed ? (
            <Panel title="خطوات الدفع" padded={false} bodyClassName="px-4 py-3.5">
              <Steps steps={[...PAYMENT.steps]} current={stepIndex} />
            </Panel>
          ) : null}

          {o.status === "APPROVED" ? (
            <Callout tone="success" title={S.APPROVED.title}>
              {S.APPROVED.body}
              {o.approvedAt ? <span className="block text-xs opacity-80">اتأكدنا من التحويل في {formatDate(o.approvedAt)}.</span> : null}
              <span className="mt-3 flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link href={resume ? resume.path : "/dashboard/campaigns/new"}>
                    {resume ? `${PAYMENT.resumeCta}: ${resume.label}` : PAYMENT.newCampaignCta} <ArrowLeft aria-hidden />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href="/dashboard/credits">شوف رصيدك</Link>
                </Button>
              </span>
            </Callout>
          ) : null}
          {o.status === "PENDING_REVIEW" ? (
            <Callout tone="info" title={justSubmitted ? "استلمنا الإثبات" : S.PENDING_REVIEW.title} icon={justSubmitted ? <CheckCircle2 /> : undefined}>
              {S.PENDING_REVIEW.body} {PAYMENT.noApprovalTime}
              {resume ? <span className="mt-1 block">{PAYMENT.afterApproval}</span> : null}
            </Callout>
          ) : null}
          {o.status === "EXPIRED" ? (
            <Callout tone="warning" title={S.EXPIRED.title}>
              {S.EXPIRED.body}{" "}
              <Link href={resume ? `/dashboard/credits?returnTo=${encodeURIComponent(resume.path)}&campaign=${encodeURIComponent(resume.label)}#buy` : "/dashboard/credits#buy"} className="font-semibold underline">
                اختار باقة
              </Link>
            </Callout>
          ) : null}
          {o.status === "CANCELLED" ? <Callout tone="info" title={S.CANCELLED.title}>{S.CANCELLED.body}</Callout> : null}
          {o.infoRequest && o.status === "NEEDS_INFO" ? (
            <Callout tone="warning" title={S.NEEDS_INFO.title}>
              <span className="block">{S.NEEDS_INFO.body}</span>
              <span className="mt-1 block whitespace-pre-line font-medium">{o.infoRequest}</span>
            </Callout>
          ) : null}
          {o.rejectionReason && o.status === "REJECTED" ? (
            <Callout tone="danger" title={S.REJECTED.title}>
              <span className="whitespace-pre-line">{o.rejectionReason}</span>
              <span className="mt-1 block">
                لو حوّلت فعلًا، ارفع إثبات أوضح أو{" "}
                <Link href="/contact?topic=SUPPORT" className="font-semibold underline">
                  تواصل معانا
                </Link>
                .
              </span>
            </Callout>
          ) : null}

          {o.gateway !== "PAYMOB" && SHOW_TRANSFER.includes(o.status) ? (
            <Panel title="حوّل بفودافون كاش" description="حوّل المبلغ بالظبط من تطبيق فودافون كاش، وبعدين ارفع صورة التحويل.">
              <div className="grid gap-3 sm:grid-cols-2">
                <CopyTile label={PAYMENT.toNumber} value={o.destinationNumber} copyLabel="نسخ رقم فودافون كاش" big />
                <CopyTile label={PAYMENT.exactAmount} display={formatEgp(o.amountMinor)} value={String(o.amountMinor / 100)} copyLabel="نسخ المبلغ" big />
                <CopyTile label={PAYMENT.recipient} value={o.recipientName} display={o.recipientName ?? "—"} />
                <CopyTile label={PAYMENT.reference} value={o.reference} copyLabel="نسخ رقم الطلب" mono />
              </div>
              {o.instructions ? <p className="mt-3 whitespace-pre-line rounded-md bg-muted p-3 text-[0.8125rem] leading-6 text-foreground">{o.instructions}</p> : null}
              <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">آخر ميعاد للتحويل: {formatDate(o.expiresAt)}</p>
            </Panel>
          ) : null}

          {o.canSubmitProof ? (
            <ProofForm
              orderId={orderId}
              onDone={() => {
                setJustSubmitted(true)
                mutate()
              }}
            />
          ) : null}
        </div>

        <aside className="space-y-5">
          <Panel title={PAYMENT.summaryTitle} actions={<StatusPill label={st.label} tone={st.tone} />} className="card-sheen border-gradient border-transparent">
            <div className="flex items-center gap-3">
              <HueDot hue={o.kind === "COURSE" ? "violet" : "amber"} icon={<Receipt aria-hidden />} />
              <p className="text-2xl font-semibold leading-none tracking-tight text-foreground tabular-nums">{formatEgp(o.amountMinor)}</p>
            </div>
            <p className="mt-1.5 text-[0.8125rem] text-muted-foreground">
              دفعة واحدة · من غير اشتراك
            </p>
            <div className="mt-4 border-t border-border pt-3">
              <RailList
                items={[
                  ...(o.kind === "CREDITS"
                    ? [
                        ["رصيد الشركات", `${formatNumber(o.creditsQuantity ?? o.item?.credits ?? 0)} كريدت`] as [string, string],
                        ...(o.aiInsightsQuantity ? [["رصيد التحليلات", formatNumber(o.aiInsightsQuantity)] as [string, string]] : []),
                        ...(o.deepResearchQuantity ? [["بحث متعمق", formatNumber(o.deepResearchQuantity)] as [string, string]] : []),
                      ]
                    : [["النوع", `الكورس${o.includedCourseCredits ? ` + ${formatNumber(o.includedCourseCredits)} كريدت` : ""}`] as [string, string]]),
                  ...(resume ? [["الحملة", resume.label] as [string, string]] : []),
                  ["طريقة الدفع", "فودافون كاش"],
                  ["اتعمل", formatDate(o.createdAt, false)],
                  ["الصلاحية", formatDate(o.expiresAt, false)],
                ]}
              />
            </div>
          </Panel>

          {o.submissions.length ? (
            <Panel title="الإثباتات اللي رفعتها" className="card-sheen">
              <ul className="-my-1 divide-y divide-border text-[0.8125rem]">
                {o.submissions.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-3 py-2.5">
                    <span>
                      <span className="font-medium text-foreground">نسخة {formatNumber(s.version)}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{formatDate(s.submittedAt)}</span>
                      {s.customerReference ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          مرجع <span dir="ltr">{s.customerReference}</span>
                        </span>
                      ) : null}
                    </span>
                    <StatusPill label={SUB_STATUS[s.status] ?? s.status} tone={SUB_TONE[s.status] ?? "info"} />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <div className="relative isolate overflow-hidden rounded-xl border border-border bg-[#F8FAFC] p-4">
            <div aria-hidden className="bg-dots mask-radial pointer-events-none absolute -end-6 -top-6 -z-10 h-32 w-40 opacity-70" />
            <HueDot hue="slate" icon={<LifeBuoy aria-hidden />} size="sm" />
            <p className="mt-3 text-sm font-semibold text-foreground">محتاج مساعدة؟</p>
            <p className="mt-1 text-[0.8125rem] leading-6 text-muted-foreground">لو حوّلت والتفعيل اتأخر، ابعتلنا رقم الطلب وهنراجعه.</p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href="/contact?topic=SUPPORT">تواصل مع الدعم</Link>
            </Button>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="تلغي الطلب؟"
        description="لو حوّلت فلوس بالفعل متلغيش — ارفع الإثبات بدل كده."
        confirmLabel="الغي الطلب"
        destructive
        busy={cancelling}
        onConfirm={cancel}
      />
    </Page>
  )
}

const SUB_TONE: Record<string, Tone> = { APPROVED: "success", REJECTED: "danger", NEEDS_INFO: "warning", SUPERSEDED: "neutral" }

function CopyTile({ label, value, display, copyLabel, big, mono }: { label: string; value: string | null; display?: ReactNode; copyLabel?: string; big?: boolean; mono?: boolean }) {
  return (
    <div className="card-sheen flex items-center justify-between gap-3 rounded-lg border border-border bg-white px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p dir={display ? undefined : "ltr"} className={`mt-0.5 truncate text-start font-semibold text-foreground tabular-nums ${big ? "text-lg tracking-wide" : "text-sm"} ${mono ? "font-mono" : ""}`}>
          {display ?? value ?? "—"}
        </p>
      </div>
      {value && copyLabel ? <CopyButton value={value} label={copyLabel} /> : null}
    </div>
  )
}

function ProofForm({ orderId, onDone }: { orderId: string; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [sender, setSender] = useState("")
  const [ref, setRef] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!file) return setErr("لازم تختار صورة التحويل")
    if (!ACCEPT.split(",").includes(file.type)) return setErr("الصورة لازم تكون JPG أو PNG أو WebP")
    if (file.size > 15_000_000) return setErr("الصورة كبيرة جدًا")
    const form = new FormData()
    form.append("file", file)
    if (sender.trim()) form.append("senderNumber", sender.trim())
    if (ref.trim()) form.append("customerReference", ref.trim())
    setBusy(true)
    try {
      await api(`/api/payments/${orderId}/proof`, { form })
      setFile(null)
      setSender("")
      setRef("")
      onDone()
    } catch (e2) {
      setErr(errorMessage(e2))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title={PAYMENT.proofTitle} description={PAYMENT.proofHint}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <label
          htmlFor="proof-file"
          className="relative isolate flex cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-lg border border-dashed border-input bg-[#F8FAFC] px-6 py-7 text-center transition-colors focus-within:ring-2 focus-within:ring-focus/40 hover:border-[#A9B4C4] hover:bg-muted/70"
        >
          <span aria-hidden className="bg-dots mask-radial pointer-events-none absolute inset-0 -z-10 opacity-60" />
          <HueDot hue="blue" icon={<ImageUp aria-hidden />} />
          <span className="text-sm font-medium text-foreground">{file ? file.name : "اضغط واختار صورة التحويل *"}</span>
          <span className="text-xs text-muted-foreground">JPG أو PNG أو WebP · لحد 15 ميجا</span>
          <input id="proof-file" type="file" accept={ACCEPT} required className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sender">الرقم اللي حوّلت منه (اختياري)</Label>
            <Input id="sender" dir="ltr" inputMode="tel" maxLength={20} value={sender} onChange={(e) => setSender(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="txref">رقم العملية (اختياري)</Label>
            <Input id="txref" dir="ltr" maxLength={64} value={ref} onChange={(e) => setRef(e.target.value)} />
          </div>
        </div>
        {err ? (
          <p role="alert" className="text-[0.8125rem] font-medium text-destructive">
            {err}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? "بنرفع..." : PAYMENT.submit}
          </Button>
          <p className="text-xs text-muted-foreground">{PAYMENT.proofNote}</p>
        </div>
      </form>
    </Panel>
  )
}
