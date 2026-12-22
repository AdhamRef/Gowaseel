"use client"

import Link from "next/link"
import { useState } from "react"
import type { SWRResponse } from "swr"
import { toast } from "sonner"
import { ChevronLeft, Clock, ImageOff, Inbox, Mail, MessageCircle, PartyPopper } from "lucide-react"
import { api } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber } from "@/lib/client/format"
import { Callout, DataTable, EmptyState, ErrorState, LoadingRows, StatusPill, cardBase, focusRing } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { WAIT_TONE, adminOrderStatus, ageText, counted, orderHref, type WaitLevel } from "./queue-logic"
import { ConfirmDialog, errorMessage, FlagBadges, KIND_LABELS, useBusy } from "./shared"
import { RowLink } from "./table-helpers"

export interface PlanLite {
  label?: string | null
}

export interface QueueItem {
  id: string
  reference: string
  kind: "CREDITS" | "COURSE"
  status: string
  amountMinor: number
  flags: string[]
  createdAt: string
  updatedAt: string
  itemSnapshot?: unknown
  user: { id: string; name: string | null; email: string } | null
  waitingSince: string | null
  waitingMinutes: number | null
  waitingLevel: WaitLevel
  expectedAmountMinor: number
  proof: { submissionId: string; version: number; thumbnailUrl: string; submittedAt: string; senderNumber: string | null; customerReference: string | null } | null
  buyerWhatsapp: string | null
  followUpLink: string | null
  plan: PlanLite | null
}

const nameOf = (u: { name: string | null; email: string } | null) => u?.name || u?.email || "حساب محذوف"

/** Package or course name as it was sold (saved with the order). */
export function snapshotName(s: unknown): string | null {
  if (s && typeof s === "object") {
    const o = s as Record<string, unknown>
    for (const k of ["name", "title", "packageName", "courseTitle"]) if (typeof o[k] === "string" && o[k]) return o[k] as string
  }
  return null
}

const productOf = (o: QueueItem) => snapshotName(o.itemSnapshot) || KIND_LABELS[o.kind] || "طلب"

/** How long this proof has been waiting. The words carry the meaning; the colour only speeds it up. */
export function WaitChip({ minutes, level, className }: { minutes: number; level: WaitLevel; className?: string }) {
  return (
    <StatusPill
      tone={WAIT_TONE[level] ?? "neutral"}
      className={className}
      label={
        <>
          <Clock className="size-3.5" aria-hidden />
          <span className="sr-only">مستني </span>
          {ageText(minutes) === "لسه دلوقتي" ? "دلوقتي" : `من ${ageText(minutes)}`}
        </>
      }
    />
  )
}

/** 48px proof preview. The endpoint is admin-only and audited, so it loads only when it is on screen. */
export function ProofThumb({ url, className }: { url: string | null | undefined; className?: string }) {
  const [failed, setFailed] = useState(false)
  const box = cn("size-12 shrink-0 overflow-hidden rounded-md border border-border bg-muted", className)
  if (!url || failed)
    return (
      <span className={cn(box, "inline-flex items-center justify-center text-subtle-foreground")}>
        <ImageOff className="size-5" aria-hidden />
        <span className="sr-only">مفيش صورة</span>
      </span>
    )
  return (
    <img src={url} alt="صورة التحويل" width={48} height={48} loading="lazy" onError={() => setFailed(true)} className={cn(box, "object-cover object-top")} />
  )
}

function Status({ o, showStatus }: { o: QueueItem; showStatus: boolean }) {
  if (o.waitingMinutes !== null && o.status === "PENDING_REVIEW") return <WaitChip minutes={o.waitingMinutes} level={o.waitingLevel} />
  if (showStatus) return <StatusPill {...adminOrderStatus(o.status)} />
  return <span className="text-meta text-muted-foreground">{formatDate(o.updatedAt)}</span>
}

/** The inbox: oldest proof first (the API's order). `showStatus` for the mixed history view. */
export function QueueTable({ items, showStatus = false }: { items: QueueItem[]; showStatus?: boolean }) {
  return (
    <DataTable
      caption="طلبات الدفع"
      head={["الصورة", "الطلب", "العميل", <span key="a" className="block text-end">المبلغ</span>, showStatus ? "الحالة" : "مستني", "تنبيهات", <span key="x" className="sr-only">افتح</span>]}
      rows={items}
      renderCard={(o) => (
        <Link href={orderHref(o.id)} className={cn(cardBase, "flex items-start gap-3 p-4 shadow-none active:bg-canvas", focusRing)}>
          <ProofThumb url={o.proof?.thumbnailUrl} className="size-14" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="num text-lg font-semibold text-foreground">{formatEgp(o.expectedAmountMinor)}</span>
              <ChevronLeft className="size-5 shrink-0 self-center text-subtle-foreground" aria-hidden />
            </span>
            <span className="block truncate text-sm text-foreground">{nameOf(o.user)}</span>
            <span className="block truncate text-meta text-muted-foreground">
              {productOf(o)} · <span dir="ltr" className="num">{o.reference}</span>
            </span>
            <span className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Status o={o} showStatus={showStatus} />
              {o.flags.length ? <FlagBadges flags={o.flags} /> : null}
            </span>
          </span>
        </Link>
      )}
    >
      {items.map((o) => (
        <tr key={o.id}>
          <td>
            <ProofThumb url={o.proof?.thumbnailUrl} />
          </td>
          <td>
            <RowLink href={orderHref(o.id)} ltr>{o.reference}</RowLink>
            <div className="text-meta text-muted-foreground">{productOf(o)}</div>
          </td>
          <td className="max-w-[15rem]">
            <div className="truncate font-medium text-foreground">{nameOf(o.user)}</div>
            {o.user?.name ? <div dir="ltr" className="truncate text-end text-meta text-muted-foreground">{o.user.email}</div> : null}
          </td>
          <td className="num whitespace-nowrap text-end text-base font-semibold text-foreground">{formatEgp(o.expectedAmountMinor)}</td>
          <td>
            <Status o={o} showStatus={showStatus} />
          </td>
          <td>{o.flags.length ? <FlagBadges flags={o.flags} /> : <span className="text-meta text-subtle-foreground">مفيش</span>}</td>
          <td className="text-end">
            <Button asChild size="sm" variant={o.status === "PENDING_REVIEW" ? "secondary" : "ghost"}>
              <Link href={orderHref(o.id)} aria-label={`${o.status === "PENDING_REVIEW" ? "راجع" : "افتح"} ${o.reference}`}>
                {o.status === "PENDING_REVIEW" ? "راجع" : "افتح"}
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
          </td>
        </tr>
      ))}
    </DataTable>
  )
}

export function QueueEmpty() {
  return <EmptyState icon={<Inbox />} title="مفيش تحويلات مستنياك" description="أول ما عميل يرفع صورة تحويل هتظهر هنا، والأقدم دايمًا فوق." />
}

/* ------------------------------ recovery ------------------------------ */

interface RecoveryItem {
  id: string
  reference: string
  kind?: string
  amountMinor: number
  createdAt: string
  expiresAt: string
  ageMinutes: number
  stage: "2h" | "24h"
  remindersSent: string[]
  user: { id: string; name: string | null; email: string } | null
  buyerWhatsapp: string | null
  followUpLink: string | null
  plan: PlanLite | null
}
export interface RecoveryResponse {
  items: RecoveryItem[]
  counts: Record<"2h" | "24h", number>
  mailConfigured: boolean
}

const STAGE: Record<RecoveryItem["stage"], string> = { "2h": "عدّى ساعتين", "24h": "عدّى يوم" }
const reminderDue = (o: RecoveryItem) => !o.remindersSent.includes(o.stage) && !(o.stage === "2h" && o.remindersSent.includes("24h"))

function WhatsappButton({ o, block }: { o: RecoveryItem; block?: boolean }) {
  if (!o.followUpLink) return <span className="text-meta text-muted-foreground">ما وافقش على واتساب</span>
  return (
    <Button asChild size="sm" variant="outline" block={block}>
      <a href={o.followUpLink} target="_blank" rel="noopener noreferrer" aria-label={`افتح واتساب مع ${nameOf(o.user)}`}>
        <MessageCircle className="text-success" aria-hidden /> كلّمه على واتساب
      </a>
    </Button>
  )
}

const remindedText = (o: RecoveryItem) => (o.remindersSent.length ? `اتبعتله ${counted(o.remindersSent.length, "تذكير", "تذكيرين", "تذكيرات", "تذكير")}` : "لسه ما اتبعتلوش تذكير")

/** Orders that were created but never paid: the warmest people to follow up with. */
export function RecoveryPanel({ swr }: { swr: SWRResponse<RecoveryResponse> }) {
  const { data, error, mutate } = swr
  const { busy, run } = useBusy()
  const [confirm, setConfirm] = useState(false)
  if (error) return <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
  if (!data) return <LoadingRows />
  if (!data.items.length)
    return <EmptyState icon={<PartyPopper />} title="مفيش طلبات واقفة قبل الدفع" description="الطلب بيظهر هنا لو عدّى عليه ساعتين من غير تحويل، وقبل ما ينتهي." />

  const due = data.items.filter(reminderDue).length
  async function send() {
    await run(async () => {
      try {
        const r = await api<{ sent: number; skipped: number; mailConfigured: boolean }>("/api/admin/payments", { method: "POST", body: { action: "SEND_REMINDERS" } })
        if (r.sent > 0) toast.success(`اتبعت ${counted(r.sent, "تذكير واحد", "تذكيرين", "تذكيرات", "تذكير")} بالإيميل`)
        else toast.info("مفيش تذكيرات اتبعتت. كل واحد مستحق اتبعتله قبل كده.")
        await mutate()
      } catch (e) {
        toast.error(errorMessage(e))
      } finally {
        setConfirm(false)
      }
    })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[38rem] text-sm text-muted-foreground">
          الناس دي اختارت باقة ووقفت قبل التحويل. رسالة واتساب جاهزة ومكتوبة، بتراجعها وتبعتها بنفسك.
        </p>
        {data.mailConfigured && due > 0 ? (
          <Button variant="outline" onClick={() => setConfirm(true)}>
            <Mail aria-hidden /> ابعت {counted(due, "تذكير واحد", "تذكيرين", "تذكيرات", "تذكير")} بالإيميل
          </Button>
        ) : null}
      </div>
      {!data.mailConfigured ? <Callout tone="warning">إرسال الإيميل لسه مش متظبط على السيرفر، فالتذكيرات متوقفة. تقدر تتابع على واتساب.</Callout> : null}
      <div className="border-t border-border pt-5 sm:pt-6">
        <DataTable
          caption="طلبات ما اتدفعتش"
          head={["الطلب", "العميل", <span key="a" className="block text-end">المبلغ</span>, "اتعمل", "التذكيرات", "ينتهي", <span key="w" className="sr-only">متابعة</span>]}
          rows={data.items}
          renderCard={(o) => (
            <article className={cn(cardBase, "p-4 shadow-none")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="num text-lg font-semibold text-foreground">{formatEgp(o.amountMinor)}</p>
                  <p className="truncate text-sm text-foreground">{nameOf(o.user)}</p>
                  <RowLink href={orderHref(o.id)} ltr>{o.reference}</RowLink>
                </div>
                <StatusPill tone={o.stage === "24h" ? "warning" : "neutral"} label={`من ${ageText(o.ageMinutes)}`} />
              </div>
              <p className="mb-3 text-meta text-muted-foreground">{remindedText(o)} · ينتهي {formatDate(o.expiresAt)}</p>
              <WhatsappButton o={o} block />
            </article>
          )}
        >
          {data.items.map((o) => (
            <tr key={o.id}>
              <td>
                <RowLink href={orderHref(o.id)} ltr>{o.reference}</RowLink>
                {o.plan?.label ? <div className="text-meta text-muted-foreground">{o.plan.label}</div> : null}
              </td>
              <td className="max-w-[15rem]">
                <div className="truncate font-medium text-foreground">{nameOf(o.user)}</div>
                {o.user?.name ? <div dir="ltr" className="truncate text-end text-meta text-muted-foreground">{o.user.email}</div> : null}
              </td>
              <td className="num whitespace-nowrap text-end text-base font-semibold text-foreground">{formatEgp(o.amountMinor)}</td>
              <td>
                <StatusPill tone={o.stage === "24h" ? "warning" : "neutral"} label={`من ${ageText(o.ageMinutes)}`} />
                <span className="sr-only">{STAGE[o.stage]}</span>
              </td>
              <td className="text-meta text-muted-foreground">{remindedText(o)}</td>
              <td className="whitespace-nowrap text-meta text-muted-foreground">{formatDate(o.expiresAt)}</td>
              <td className="text-end">
                <WhatsappButton o={o} />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        busy={busy}
        title="تبعت التذكيرات دلوقتي؟"
        confirmLabel="ابعت التذكيرات"
        description={<p>هيوصل إيميل لـ {formatNumber(due)} من أصحاب الطلبات اللي ما اتدفعتش. كل تذكير بيتبعت مرة واحدة بس.</p>}
        onConfirm={() => void send()}
      />
    </div>
  )
}
