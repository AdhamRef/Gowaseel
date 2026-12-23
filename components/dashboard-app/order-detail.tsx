"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, CheckCircle2, Clock, Loader2, MessageCircle, PartyPopper, ShieldCheck } from "lucide-react"
import { PAYMENT } from "@/content/copy"
import { readReturnTo } from "@/server/campaigns/resume"
import { claimOnce, pixel } from "@/lib/client/track"
import { purchaseEventId } from "@/server/analytics/events"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { Callout, ErrorState, LoadingRows, Page, PageHeader } from "@/components/kit"
import { OrderStatusBadge, StatusBadge } from "@/components/kit/status-badge"
import { ORDER_STATUS, type OrderStatus } from "@/components/kit/status"
import { ReceiptRow } from "@/components/kit/receipt"
import { ActionBar } from "@/components/kit/action-bar"
import { Guilloche } from "@/components/brand/guilloche"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CopyField } from "@/components/billing/copy-field"
import { FounderCard, FOUNDER_ON } from "@/components/billing/founder-card"
import { ProofForm } from "@/components/billing/proof-dropzone"
import { PaymentTracker } from "@/components/billing/waiting-tracker"
import { egp, groupWallet, reviewWindowLabel, walletDigits } from "@/components/billing/logic"
import type { PackagesResponse } from "@/components/billing/checkout"
import { CTA_NOTE } from "@/content/plans"
import { ConfirmDialog, errorMessage } from "./shared"

interface Support {
  receiverName: string | null
  wallet: string | null
  supportHours: string | null
  reviewWindowMinutes: number | null
  whatsappNumber: string | null
  whatsappLink: string | null
}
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
  /** Plan orders after approval: the campaign that started by itself (jobId null = not running). */
  campaign?: { planId: string; jobId: string | null } | null
  /** Phase 1: «مطاعم · الجيزة» for plan orders. */
  plan?: { id: string; label: string } | null
  support?: Support
  waitingSince?: string | null
  submissions: { id: string; version: number; status: string; submittedAt: string; customerReference: string | null; rejectionReason: string | null }[]
}

const SHOW_TRANSFER = ["AWAITING_TRANSFER", "NEEDS_INFO", "REJECTED"]
const SUB_STATUS: Record<string, { label: string; status: string }> = {
  PENDING: { label: "بنراجعها", status: "PENDING_REVIEW" },
  PENDING_REVIEW: { label: "بنراجعها", status: "PENDING_REVIEW" },
  APPROVED: { label: "اتقبلت", status: "APPROVED" },
  REJECTED: { label: "اترفضت", status: "REJECTED" },
  NEEDS_INFO: { label: "محتاجة توضيح", status: "NEEDS_INFO" },
  SUPERSEDED: { label: "اتبدلت بصورة أحدث", status: "CANCELLED" },
}
const S = PAYMENT.status
const O = PAYMENT.order
const W = PAYMENT.wait

/**
 * Pure: what the approved-order callout says and where its button goes.
 * A paid plan launches by itself on approval, so link to its results (or the
 * plan if it isn't running) — never «ابدأ حملة» → the builder.
 */
export function approvedView(campaign: { planId: string; jobId: string | null } | null, resume: { path: string; label: string } | null) {
  if (campaign?.jobId) return { title: PAYMENT.launchedTitle, body: PAYMENT.launchedBody(resume?.label ?? null), href: `/dashboard/results/${campaign.jobId}`, cta: PAYMENT.launchedCta }
  if (campaign) return { title: PAYMENT.status.APPROVED.title, body: PAYMENT.planNeedsStepBody, href: `/dashboard/plans/${campaign.planId}`, cta: PAYMENT.planCta }
  if (resume) return { title: PAYMENT.status.APPROVED.title, body: PAYMENT.status.APPROVED.body, href: resume.path, cta: `${PAYMENT.resumeCta}: ${resume.label}` }
  return { title: PAYMENT.status.APPROVED.title, body: PAYMENT.status.APPROVED.body, href: "/dashboard/campaigns/new", cta: PAYMENT.newCampaignCta }
}

export function OrderDetail({ orderId }: { orderId: string }) {
  const { data, error, mutate } = useSWR<{ order: Order }>(`/api/payments/${orderId}`, fetcher, {
    // Card orders: the gateway's callback flips the status — poll while we wait for it.
    refreshInterval: (d) => (d?.order.status === "PENDING_REVIEW" ? 15000 : d?.order.gateway === "PAYMOB" && d.order.status === "AWAITING_TRANSFER" ? 4000 : 0),
  })
  const catalog = useSWR<PackagesResponse>("/api/packages", fetcher)
  const [justSubmitted, setJustSubmitted] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [formOnScreen, setFormOnScreen] = useState(false)
  const canUpload = !!data?.order.canSubmitProof
  useEffect(() => {
    if (!canUpload) return
    const el = document.getElementById("proof")
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(([e]) => setFormOnScreen(e.isIntersecting), { rootMargin: "0px 0px -96px 0px" })
    io.observe(el)
    return () => io.disconnect()
  }, [canUpload])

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
  const status = (o.status in ORDER_STATUS ? o.status : "CANCELLED") as OrderStatus
  const itemName = o.item?.name ?? o.item?.title ?? (o.kind === "COURSE" ? "الكورس" : "باقة")
  const resume = readReturnTo(o.item)
  const approved = approvedView(o.campaign ?? null, resume)
  const support = o.support
  const receiver = support ? support.receiverName : o.recipientName
  const wallet = support?.wallet ?? o.destinationNumber
  const isCard = o.gateway === "PAYMOB"
  const closed = o.status === "EXPIRED" || o.status === "CANCELLED"
  const planLabel = o.plan?.label ?? resume?.label ?? null
  const perRecord = Math.max(1, catalog.data?.creditsPerRecord ?? 1)
  const aiOn = catalog.data?.aiAvailable === true
  const amount = egp(o.amountMinor)
  const amountDigits = String(o.amountMinor % 100 === 0 ? o.amountMinor / 100 : (o.amountMinor / 100).toFixed(2))
  const newOrderHref = resume ? `/dashboard/credits?returnTo=${encodeURIComponent(resume.path)}&campaign=${encodeURIComponent(resume.label)}#buy` : o.plan ? `/dashboard/credits?plan=${o.plan.id}#buy` : "/dashboard/credits#buy"
  const window_ = reviewWindowLabel(support?.reviewWindowMinutes)
  const waLabel = o.status === "AWAITING_TRANSFER" || o.status === "NEEDS_INFO" ? PAYMENT.whatsapp.sendProof : PAYMENT.whatsapp.talk

  async function cancel() {
    setCancelling(true)
    try {
      await api(`/api/payments/${orderId}/cancel`, { method: "POST" })
      toast.success(O.cancelled)
      setCancelOpen(false)
      mutate()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setCancelling(false)
    }
  }

  const waButton = support?.whatsappLink ? (
    <Button asChild variant="outline" size="lg">
      <a href={support.whatsappLink} target="_blank" rel="noopener noreferrer" data-cta="order-whatsapp">
        <MessageCircle aria-hidden className="text-success" /> {waLabel}
      </a>
    </Button>
  ) : null

  return (
    <Page className="max-w-[72rem] max-md:pb-32">
      <PageHeader
        back={{ href: "/dashboard/credits#orders", label: O.back }}
        eyebrow={
          <bdi dir="ltr" className="num">
            {o.reference}
          </bdi>
        }
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0">{itemName}</span>
            <OrderStatusBadge status={status} />
          </span>
        }
        description={planLabel ?? undefined}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {!closed && !isCard ? (
            // Phones: while the buyer still has to transfer, amount → wallet → upload come first (§1.3).
            <section aria-label="خطوات الدفع" className={cn("rounded-2xl border bg-card p-5 shadow-card sm:p-6", SHOW_TRANSFER.includes(o.status) && "max-lg:order-3")}>
              <PaymentTracker autoStart={!!o.plan && !(o.status === "APPROVED" && !o.campaign?.jobId)} status={o.status} />
            </section>
          ) : null}

          {isCard && o.status === "AWAITING_TRANSFER" ? (
            <section role="status" aria-live="polite" className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
              <h2 className="flex items-center gap-2 text-h3 font-semibold text-foreground">
                <Loader2 className="size-5 animate-spin text-primary motion-reduce:animate-none" aria-hidden /> {PAYMENT.card.waitingTitle}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{PAYMENT.card.waitingBody}</p>
              <Button
                className="mt-4"
                size="lg"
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
            </section>
          ) : null}

          {o.status === "APPROVED" ? (
            <section className="relative overflow-hidden rounded-2xl border border-success/25 bg-success-soft p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-success text-success-foreground">
                  <PartyPopper className="size-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-h3 font-semibold text-success-ink">{approved.title}</h2>
                  <p className="mt-1 text-sm text-foreground">{approved.body}</p>
                  {o.approvedAt ? <p className="mt-1 text-meta text-muted-foreground">{O.approvedOn(formatDate(o.approvedAt))}</p> : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {/* Phones: this action sits in the ActionBar. */}
                    <Button asChild size="lg" className="max-md:hidden">
                      <Link href={approved.href}>
                        {approved.cta} <ArrowLeft aria-hidden />
                      </Link>
                    </Button>
                    <Button asChild size="lg" variant="outline">
                      <Link href="/dashboard/credits">{O.seeBalance}</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {o.status === "PENDING_REVIEW" ? (
            <section aria-labelledby="wait-title" className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
              <h2 id="wait-title" className="flex items-center gap-2 text-h3 font-semibold text-foreground">
                <CheckCircle2 className="size-5 text-success" aria-hidden /> {justSubmitted ? PAYMENT.dropzone.received : S.PENDING_REVIEW.title}
              </h2>
              <p className="mt-2 text-sm text-foreground">{o.plan ? S.PENDING_REVIEW.body : PAYMENT.topUp.pendingBody}</p>
              <ul className="mt-4 space-y-2 text-sm text-foreground">
                {FOUNDER_ON ? (
                  <li className="flex items-start gap-2">
                    <ShieldCheck className="mt-1 size-4 shrink-0 text-primary" aria-hidden /> {W.whoReviews}
                  </li>
                ) : null}
                <li className="flex items-start gap-2">
                  <Clock className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  <span>{window_ ? W.window(window_) : PAYMENT.noApprovalTime}</span>
                </li>
                {support?.supportHours ? (
                  <li className="flex items-start gap-2 text-muted-foreground">
                    <Clock className="mt-1 size-4 shrink-0 opacity-0" aria-hidden /> {W.hours(support.supportHours)}
                  </li>
                ) : null}
              </ul>
              <h3 className="mt-5 text-sm font-semibold text-foreground">{W.nextTitle}</h3>
              <ol className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                {(o.plan ? W.next : W.next.map((t, i) => (i === 1 ? PAYMENT.topUp.nextBalance : t))).map((t, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span aria-hidden className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                      {i + 1}
                    </span>
                    {t}
                  </li>
                ))}
              </ol>
              {waButton ? <div className="mt-5">{waButton}</div> : null}
            </section>
          ) : null}

          {o.status === "NEEDS_INFO" ? (
            <section className="rounded-2xl border border-warning/30 bg-warning-soft p-5 sm:p-6">
              <h2 className="text-h3 font-semibold text-warning-ink">{S.NEEDS_INFO.title}</h2>
              <p className="mt-1 text-sm text-foreground">{S.NEEDS_INFO.body}</p>
              {o.infoRequest ? (
                <blockquote className="mt-3 whitespace-pre-line rounded-lg border bg-card px-4 py-3 text-sm font-medium text-foreground">
                  <span className="mb-1 block text-meta font-normal text-muted-foreground">{O.noteTitle}</span>
                  {o.infoRequest}
                </blockquote>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                {o.canSubmitProof ? (
                  <Button asChild size="lg">
                    <a href="#proof">{O.reupload}</a>
                  </Button>
                ) : null}
                {waButton}
              </div>
            </section>
          ) : null}

          {o.status === "REJECTED" ? (
            <section className="rounded-2xl border border-destructive/25 bg-destructive-soft p-5 sm:p-6">
              <h2 className="text-h3 font-semibold text-destructive-ink">{S.REJECTED.title}</h2>
              <p className="mt-1 text-sm text-foreground">{S.REJECTED.body}</p>
              {o.rejectionReason ? (
                <blockquote className="mt-3 whitespace-pre-line rounded-lg border bg-card px-4 py-3 text-sm font-medium text-foreground">
                  <span className="mb-1 block text-meta font-normal text-muted-foreground">{O.noteTitle}</span>
                  {o.rejectionReason}
                </blockquote>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                {o.canSubmitProof ? (
                  <Button asChild size="lg">
                    <a href="#proof">{O.reupload}</a>
                  </Button>
                ) : (
                  <Button asChild size="lg">
                    <Link href={newOrderHref}>{O.newOrder}</Link>
                  </Button>
                )}
                {waButton ?? (
                  <Button asChild size="lg" variant="outline">
                    <Link href="/contact?topic=SUPPORT">{PAYMENT.whatsapp.support}</Link>
                  </Button>
                )}
              </div>
            </section>
          ) : null}

          {closed ? (
            <Callout tone={o.status === "EXPIRED" ? "warning" : "info"} title={S[o.status].title}>
              {S[o.status].body}{" "}
              <Link href={newOrderHref} className="font-semibold underline underline-offset-4">
                {O.newOrder}
              </Link>
            </Callout>
          ) : null}

          {!isCard && SHOW_TRANSFER.includes(o.status) ? (
            <section aria-labelledby="transfer-title" className={cn("relative overflow-hidden rounded-2xl border bg-card shadow-card", o.status !== "AWAITING_TRANSFER" && "order-2")}>
              <div className="relative border-b bg-canvas px-5 py-4 sm:px-6">
                <Guilloche variant="wave" className="pointer-events-none absolute inset-0 size-full text-primary/[0.07]" />
                <h2 id="transfer-title" className="relative text-h3 font-semibold text-foreground">
                  {o.status === "AWAITING_TRANSFER" ? (o.plan ? PAYMENT.headline : PAYMENT.topUp.headline) : PAYMENT.order.transferDetails}
                </h2>
                <p className="relative mt-0.5 text-sm text-muted-foreground">
                  {o.status === "AWAITING_TRANSFER" ? S.AWAITING_TRANSFER.body : PAYMENT.order.transferDetailsBody}
                </p>
              </div>
              <div className="space-y-3 p-5 sm:p-6">
                <CopyField label={PAYMENT.exactAmount} display={amount} value={amountDigits} copyLabel="انسخ المبلغ" size="lg" ltr={false} />
                {wallet ? <CopyField label={PAYMENT.toNumber} display={groupWallet(wallet)} value={walletDigits(wallet)} copyLabel="انسخ رقم المحفظة" size="lg" /> : null}
                {receiver ? (
                  <div className="flex items-start gap-3 rounded-lg bg-canvas px-4 py-3">
                    <ShieldCheck className="mt-1 size-5 shrink-0 text-success" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-meta text-muted-foreground">{PAYMENT.recipient}</p>
                      <p className="font-semibold text-foreground">{receiver}</p>
                      <p className="text-meta text-muted-foreground">{PAYMENT.recipientHint}</p>
                    </div>
                  </div>
                ) : null}
                <CopyField label={PAYMENT.reference} display={o.reference} value={o.reference} copyLabel="انسخ رقم الطلب" hint={PAYMENT.referenceHint} />
                {o.instructions ? <p className="whitespace-pre-line rounded-lg bg-muted px-4 py-3 text-sm text-foreground">{o.instructions}</p> : null}
                <p className="text-meta text-muted-foreground">{O.expires(formatDate(o.expiresAt))}</p>
              </div>
            </section>
          ) : null}

          {!isCard && o.status === "AWAITING_TRANSFER" ? (
            <FounderCard compact whatsappLink={support?.whatsappLink} whatsappLabel={waLabel} hours={support?.supportHours} className="lg:hidden" />
          ) : null}

          {o.canSubmitProof ? (
            <ProofForm
              orderId={orderId}
              file={file}
              onFile={setFile}
              onBusy={setUploading}
              onDone={() => {
                setJustSubmitted(true)
                mutate()
                window.scrollTo({ top: 0 })
              }}
            />
          ) : null}

          {o.status === "AWAITING_TRANSFER" ? (
            <p className="text-sm text-muted-foreground max-lg:order-4">
              <button type="button" onClick={() => setCancelOpen(true)} className="min-h-11 font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">
                {O.cancelLink}
              </button>
            </p>
          ) : null}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20">
          <section aria-labelledby="order-summary" className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
            <h2 id="order-summary" className="text-meta font-semibold text-muted-foreground">
              {PAYMENT.summaryTitle}
            </h2>
            <dl className="mt-3 space-y-2.5">
              {planLabel ? <ReceiptRow label={PAYMENT.checkout.rows.campaign} value={<span className="font-sans">{planLabel}</span>} /> : null}
              <ReceiptRow label="الباقة" value={<span className="font-sans">{itemName}</span>} />
              {o.kind === "CREDITS" ? (
                <ReceiptRow label={PAYMENT.checkout.rows.clients} value={formatNumber(Math.floor((o.creditsQuantity ?? o.item?.credits ?? 0) / perRecord))} />
              ) : null}
              {aiOn && o.aiInsightsQuantity ? <ReceiptRow label={PAYMENT.checkout.rows.messages} value={formatNumber(o.aiInsightsQuantity)} muted /> : null}
              <ReceiptRow label={PAYMENT.checkout.rows.method} value={<span className="font-sans">{isCard ? "كارت أو محفظة" : PAYMENT.checkout.rows.methodValue}</span>} muted />
              <ReceiptRow label="اتعمل" value={formatDate(o.createdAt, false)} muted />
            </dl>
            <div className="mt-4 flex items-end justify-between gap-3 border-t border-dashed border-border-strong pt-4">
              <span className="pb-1 text-sm font-semibold text-foreground">{PAYMENT.checkout.total}</span>
              <span className="num text-kpi font-bold text-foreground">{amount}</span>
            </div>
            <p className="mt-3 text-meta text-muted-foreground">{CTA_NOTE}</p>
          </section>

          {FOUNDER_ON ? (
            <FounderCard className={!isCard && SHOW_TRANSFER.includes(o.status) ? "max-lg:hidden" : undefined} whatsappLink={support?.whatsappLink} whatsappLabel={waLabel} hours={support?.supportHours} />
          ) : (
            <section className="rounded-2xl border bg-card p-5 shadow-card">
              <p className="text-sm text-foreground">{PAYMENT.whatsapp.help}</p>
              <div className="mt-3">
                {waButton ?? (
                  <Button asChild variant="outline">
                    <Link href="/contact?topic=SUPPORT">{PAYMENT.whatsapp.support}</Link>
                  </Button>
                )}
              </div>
            </section>
          )}

          {o.submissions.length ? (
            <section aria-labelledby="subs-title" className="rounded-2xl border bg-card p-5 shadow-card">
              <h2 id="subs-title" className="text-sm font-semibold text-foreground">
                {PAYMENT.dropzone.versions}
              </h2>
              <ul className="mt-2 divide-y text-sm">
                {o.submissions.map((s) => {
                  const st = SUB_STATUS[s.status] ?? { label: s.status, status: "PENDING_REVIEW" }
                  return (
                    <li key={s.id} className="flex items-start justify-between gap-3 py-3">
                      <span className="min-w-0">
                        <span className="block font-semibold text-foreground">{PAYMENT.dropzone.version(formatNumber(s.version))}</span>
                        <span className="block text-meta text-muted-foreground">{formatDate(s.submittedAt)}</span>
                        {s.customerReference ? (
                          <span className="block text-meta text-muted-foreground">
                            {PAYMENT.dropzone.txRefLabel}{" "}
                            <bdi dir="ltr" className="num">
                              {s.customerReference}
                            </bdi>
                          </span>
                        ) : null}
                      </span>
                      <StatusBadge status={st.status}>{st.label}</StatusBadge>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>

      {o.canSubmitProof && !formOnScreen ? (
        <ActionBar>
          {file ? (
            <Button type="submit" form="proof-form" size="xl" block loading={uploading} disabled={uploading}>
              {uploading ? PAYMENT.submitting : PAYMENT.submit}
            </Button>
          ) : (
            <Button asChild size="xl" block>
              <label htmlFor="proof-file">{PAYMENT.dropzone.uploadCta}</label>
            </Button>
          )}
        </ActionBar>
      ) : o.status === "APPROVED" ? (
        <ActionBar>
          <Button asChild size="xl" block>
            <Link href={approved.href}>
              {approved.cta} <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </ActionBar>
      ) : null}

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={O.cancelTitle}
        description={O.cancelBody}
        confirmLabel={O.cancelConfirm}
        destructive
        busy={cancelling}
        onConfirm={cancel}
      />
    </Page>
  )
}
