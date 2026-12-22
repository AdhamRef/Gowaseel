"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import useSWR from "swr"
import { AlertTriangle, ChevronLeft, ImageOff, MessageCircle, SkipForward } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber } from "@/lib/client/format"
import { Callout, EmptyState, ErrorState, Page, PageHeader, Panel, SkeletonBlock, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { errorMessage, FlagBadges, JsonDetails, KIND_LABELS, RailDetails } from "@/components/admin-app/shared"
import { ScreenshotViewer } from "@/components/admin-app/screenshot-viewer"
import { PaymentDecision } from "@/components/admin-app/payment-review-actions"
import { WaitChip, snapshotName } from "@/components/admin-app/payment-queue"
import { CopyValue, RowLink } from "@/components/admin-app/table-helpers"
import { PAYMENTS_HREF, adminOrderStatus, orderHref, type WaitLevel } from "@/components/admin-app/queue-logic"

interface Submission {
  id: string
  version: number
  status: string
  senderNumber: string | null
  customerReference: string | null
  screenshotSha256: string
  screenshotMime: string
  screenshotBytes: number
  screenshotWidth: number | null
  screenshotHeight: number | null
  screenshotDeletedAt: string | null
  flags: string[]
  submittedAt: string
  adminNotes: string | null
  rejectionReason: string | null
  expectedAmountMinor?: number
  destinationNumberSnapshot?: string
}

interface OrderDetail {
  id: string
  reference: string
  kind: "CREDITS" | "COURSE"
  status: string
  itemSnapshot: unknown
  amountMinor: number
  currency: string
  creditsQuantity: number
  includedCourseCredits: number
  destinationNumberSnapshot: string
  recipientNameSnapshot: string
  expiresAt: string
  createdAt: string
  updatedAt: string
  submissionCount: number
  flags: string[]
  reviewedAt: string | null
  approvedAt: string | null
  fulfilledAt: string | null
  rejectionReason: string | null
  infoRequest: string | null
  verifiedAmountMinor: number | null
  verifiedExternalReference: string | null
  submissions: Submission[]
}

interface DetailResponse {
  order: OrderDetail
  user: { id: string; name: string | null; email: string; createdAt: string } | null
  queue?: { waitingMinutes: number | null; waitingLevel: WaitLevel; buyerWhatsapp: string | null; followUpLink: string | null; plan: { label?: string | null } | null }
  nextPendingOrderId?: string | null
  investigation: { relatedOrderIds: string[]; duplicateScreenshot: boolean; duplicateReference: boolean }
}

const SUBMISSION_STATUS: Record<string, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }> = {
  PENDING_REVIEW: { label: "مستنية مراجعتك", tone: "warning" },
  APPROVED: { label: "اتقبلت", tone: "success" },
  REJECTED: { label: "اترفضت", tone: "danger" },
  NEEDS_INFO: { label: "مستنيين رد العميل", tone: "info" },
  SUPERSEDED: { label: "اتبدلت بصورة أحدث", tone: "neutral" },
}

const BACK = { href: PAYMENTS_HREF, label: "صندوق التحويلات" }

function formatBytes(b: number) {
  if (b >= 1_000_000) return `${(b / 1_000_000).toFixed(1)} MB`
  return `${Math.round(b / 1000)} KB`
}

function Proof({ order, s, latest }: { order: OrderDetail; s: Submission; latest: boolean }) {
  const ss = SUBMISSION_STATUS[s.status] ?? { label: "حالة غير معروفة", tone: "neutral" as const }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-foreground">{latest ? "آخر صورة" : `صورة رقم ${s.version}`}</span>
        {s.status !== "PENDING_REVIEW" ? <StatusPill label={ss.label} tone={ss.tone} /> : null}
        <span className="text-meta text-muted-foreground">اترفعت {formatDate(s.submittedAt)}</span>
      </div>
      <ScreenshotViewer orderId={order.id} submissionId={s.id} version={s.version} deletedAt={s.screenshotDeletedAt} width={s.screenshotWidth} height={s.screenshotHeight} />
      {!latest && s.flags.length ? <FlagBadges flags={s.flags} /> : null}
      <details className="group">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-sm text-meta text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          بيانات الصورة
        </summary>
        <RailDetails
          items={[
            ["من رقم", <span key="s" dir="ltr" className="num">{s.senderNumber || "—"}</span>],
            ["رقم العملية", <span key="r" dir="ltr" className="num">{s.customerReference || "—"}</span>],
            ["الحجم", <span key="b" dir="ltr" className="num">{`${s.screenshotMime.replace("image/", "").toUpperCase()} · ${formatBytes(s.screenshotBytes)}${s.screenshotWidth && s.screenshotHeight ? ` · ${s.screenshotWidth}×${s.screenshotHeight}` : ""}`}</span>],
            ["بصمة الصورة", <span key="h" dir="ltr" className="num break-all text-xs">{s.screenshotSha256}</span>],
            ...(s.adminNotes ? ([["ملاحظتك", s.adminNotes]] as Array<[string, string]>) : []),
            ...(s.rejectionReason ? ([["سبب الرفض", s.rejectionReason]] as Array<[string, string]>) : []),
          ]}
        />
      </details>
    </div>
  )
}

export default function AdminPaymentDetailPage() {
  const params = useParams<{ orderId: string }>()
  const orderId = params.orderId
  const { data, error, mutate } = useSWR<DetailResponse>(orderId ? `/api/admin/payments/${orderId}` : null, fetcher)

  if (error)
    return (
      <Page>
        <PageHeader title="مراجعة تحويل" back={BACK} />
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      </Page>
    )
  if (!data)
    return (
      <Page>
        <PageHeader title="مراجعة تحويل" back={BACK} />
        <div role="status" aria-label="بنحمّل الطلب" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_26rem]">
          <SkeletonBlock className="h-[32rem]" />
          <SkeletonBlock className="hidden h-[32rem] lg:block" />
        </div>
      </Page>
    )

  const { order, user, investigation, queue } = data
  const st = adminOrderStatus(order.status)
  const isOpen = order.status === "PENDING_REVIEW" || order.status === "NEEDS_INFO"
  const hasFlags = order.flags.length > 0 || investigation.relatedOrderIds.length > 0
  const [latest, ...older] = order.submissions
  const nextId = data.nextPendingOrderId && data.nextPendingOrderId !== order.id ? data.nextPendingOrderId : null
  const product = queue?.plan?.label || snapshotName(order.itemSnapshot) || KIND_LABELS[order.kind] || "طلب"
  const credits = order.kind === "COURSE" ? order.includedCourseCredits : order.creditsQuantity

  const flags = hasFlags ? (
    <Callout tone="danger" icon={<AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden />} title="راجع التنبيه ده قبل ما توافق">
      <div className="space-y-2">
        <FlagBadges flags={order.flags} />
        {investigation.duplicateScreenshot ? <p>نفس الصورة اترفعت على طلب تاني.</p> : null}
        {investigation.duplicateReference ? <p>نفس رقم العملية اتكتب على طلب تاني.</p> : null}
        {investigation.relatedOrderIds.length > 0 ? (
          <ul className="flex flex-wrap gap-x-4">
            {investigation.relatedOrderIds.map((id, i) => (
              <li key={id}>
                <RowLink href={orderHref(id)}>افتح الطلب المرتبط{investigation.relatedOrderIds.length > 1 ? ` ${i + 1}` : ""}</RowLink>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Callout>
  ) : null

  return (
    <Page className={isOpen ? "pb-32 lg:pb-16" : undefined}>
      <PageHeader
        back={BACK}
        title={
          <span className="inline-flex flex-wrap items-center gap-2.5">
            <span dir="ltr" className="num">{order.reference}</span>
            <StatusPill label={st.label} tone={st.tone} />
            {order.status === "PENDING_REVIEW" && typeof queue?.waitingMinutes === "number" ? <WaitChip minutes={queue.waitingMinutes} level={queue.waitingLevel} /> : null}
          </span>
        }
        description={`${user?.name || user?.email || "حساب محذوف"} · ${product}`}
        actions={
          nextId ? (
            <Button asChild variant={isOpen ? "outline" : "default"} className="max-sm:w-full">
              <Link href={orderHref(nextId)}>
                <SkipForward className="rtl:-scale-x-100" aria-hidden /> {isOpen ? "روح للي بعده" : "راجع اللي عليه الدور"}
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className={isOpen ? "grid gap-5 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start" : "space-y-5"}>
        <div className="min-w-0 space-y-5">
          {isOpen ? (
            <p className="text-sm text-muted-foreground">
              <strong className="font-semibold text-foreground">الصورة لوحدها مش دليل.</strong> افتح سجل محفظة فودافون كاش واتأكد إن التحويل وصل فعلًا.
            </p>
          ) : null}
          {hasFlags ? <div className={isOpen ? "lg:hidden" : undefined}>{flags}</div> : null}
          <Panel title="صورة التحويل">
            {latest ? <Proof order={order} s={latest} latest={isOpen} /> : <EmptyState icon={<ImageOff />} title="العميل لسه ما رفعش صورة" description="أول ما يرفع صورة التحويل هتظهر هنا." />}
            {older.length ? (
              <details className="mt-5 border-t border-border pt-3">
                <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">الصور القديمة ({formatNumber(older.length)})</summary>
                <div className="mt-3 grid gap-6 sm:grid-cols-2">
                  {older.map((s) => (
                    <Proof key={s.id} order={order} s={s} latest={false} />
                  ))}
                </div>
              </details>
            ) : null}
          </Panel>

          <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
            <Panel title="الطلب">
              <RailDetails
                items={[
                  ["المبلغ المطلوب", <span key="a" className="num">{formatEgp(order.amountMinor)}</span>],
                  ["المنتج", product],
                  ["رصيد العملاء", <span key="c" className="num">{formatNumber(credits)}</span>],
                  ["المحفظة المستلمة", order.destinationNumberSnapshot ? <CopyValue key="d" value={order.destinationNumberSnapshot} label="رقم المحفظة" /> : "—"],
                  ["اسم المستلم", order.recipientNameSnapshot || "—"],
                  ["اتعمل", formatDate(order.createdAt)],
                  ...(isOpen || order.status === "AWAITING_TRANSFER" ? ([["ينتهي", formatDate(order.expiresAt)]] as Array<[string, string]>) : []),
                  ...(order.reviewedAt ? ([["آخر مراجعة", formatDate(order.reviewedAt)]] as Array<[string, string]>) : []),
                  ...(order.fulfilledAt ? ([["اتفعّل", formatDate(order.fulfilledAt)]] as Array<[string, string]>) : []),
                  ...(order.verifiedAmountMinor !== null ? ([["المبلغ اللي اتأكدت منه", formatEgp(order.verifiedAmountMinor)]] as Array<[string, string]>) : []),
                  ...(order.verifiedExternalReference ? ([["رقم العملية من السجل", order.verifiedExternalReference]] as Array<[string, string]>) : []),
                  ...(order.rejectionReason ? ([["سبب الرفض", order.rejectionReason]] as Array<[string, string]>) : []),
                  ...(order.infoRequest ? ([["اللي طلبته من العميل", order.infoRequest]] as Array<[string, string]>) : []),
                ]}
              />
              <div className="mt-3 border-t border-border pt-3">
                <JsonDetails value={order.itemSnapshot} summary="بيانات المنتج وقت الطلب" />
              </div>
            </Panel>

            <Panel title="العميل">
              {user ? (
                <>
                  <RailDetails
                    items={[
                      ["الاسم", user.name ?? "—"],
                      ["الإيميل", <span key="e" dir="ltr" className="break-all">{user.email}</span>],
                      ["مسجّل من", formatDate(user.createdAt, false)],
                    ]}
                  />
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/admin/users/${user.id}`}>
                        ملف العميل ورصيده <ChevronLeft aria-hidden />
                      </Link>
                    </Button>
                    {queue?.followUpLink ? (
                      <Button asChild variant="outline" size="sm">
                        <a href={queue.followUpLink} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="text-success" aria-hidden /> كلّمه على واتساب
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">الحساب ده اتمسح.</p>
              )}
            </Panel>
          </div>
        </div>

        {isOpen ? (
          <PaymentDecision
            key={`${order.id}:${latest?.id ?? "none"}`}
            orderId={order.id}
            status={order.status}
            expectedAmountMinor={order.amountMinor}
            reference={order.reference}
            senderNumber={latest?.senderNumber}
            customerReference={latest?.customerReference}
            destinationNumber={order.destinationNumberSnapshot}
            warning={flags}
            onStale={() => void mutate()}
          />
        ) : null}
      </div>
    </Page>
  )
}
