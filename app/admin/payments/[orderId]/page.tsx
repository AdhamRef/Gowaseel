"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import useSWR from "swr"
import { AlertTriangle, ChevronLeft, CreditCard, ImageOff, ShieldAlert, Wallet } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber, ORDER_STATUS } from "@/lib/client/format"
import { Callout, EmptyState, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, StatusPill, cardBase } from "@/components/kit"
import { cn } from "@/lib/utils"
import { errorMessage, FlagBadges, JsonDetails, KIND_LABELS, KV, RailDetails } from "@/components/admin-app/shared"
import { ScreenshotViewer } from "@/components/admin-app/screenshot-viewer"
import { PaymentReviewActions } from "@/components/admin-app/payment-review-actions"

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
  investigation: { relatedOrderIds: string[]; duplicateScreenshot: boolean; duplicateReference: boolean }
}

const SUBMISSION_STATUS: Record<string, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }> = {
  PENDING_REVIEW: { label: "تحت المراجعة", tone: "info" },
  APPROVED: { label: "اتوافق عليها", tone: "success" },
  REJECTED: { label: "اترفضت", tone: "danger" },
  NEEDS_INFO: { label: "محتاجة معلومات", tone: "warning" },
  SUPERSEDED: { label: "اتستبدلت بنسخة أحدث", tone: "neutral" },
}

const BACK = { href: "/admin/payments", label: "مراجعة المدفوعات" }

function snapshotName(s: unknown): string | null {
  if (s && typeof s === "object") {
    const o = s as Record<string, unknown>
    for (const k of ["name", "title", "packageName", "courseTitle"]) if (typeof o[k] === "string") return o[k] as string
  }
  return null
}

function formatBytes(b: number) {
  if (b >= 1_000_000) return `${(b / 1_000_000).toFixed(2)} MB`
  return `${Math.round(b / 1000)} KB`
}

export default function AdminPaymentDetailPage() {
  const params = useParams<{ orderId: string }>()
  const orderId = params.orderId
  const { data, error, isLoading, mutate } = useSWR<DetailResponse>(orderId ? `/api/admin/payments/${orderId}` : null, fetcher)

  if (error) {
    return (
      <Page>
        <PageHeader title="تفاصيل طلب الدفع" back={BACK} icon={<CreditCard />} hue="violet" />
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      </Page>
    )
  }
  if (isLoading || !data)
    return (
      <Page>
        <PageHeader title="تفاصيل طلب الدفع" back={BACK} icon={<CreditCard />} hue="violet" />
        <LoadingRows rows={8} />
      </Page>
    )

  const { order, user, investigation } = data
  const st = ORDER_STATUS[order.status] ?? { label: order.status, tone: "neutral" as const }
  const isOpen = order.status === "PENDING_REVIEW" || order.status === "NEEDS_INFO"
  const hasFlags = order.flags.length > 0 || investigation.relatedOrderIds.length > 0

  return (
    <Page>
      <PageHeader
        back={BACK}
        icon={<CreditCard />}
        hue="violet"
        title={
          <span className="inline-flex flex-wrap items-center gap-2.5">
            <span>
              طلب <span dir="ltr">{order.reference}</span>
            </span>
            <StatusPill label={st.label} tone={st.tone} />
          </span>
        }
        description={`${KIND_LABELS[order.kind] ?? order.kind} · ${formatEgp(order.amountMinor)} · اتعمل ${formatDate(order.createdAt)}`}
      />

      {/* Decision bar: verification reminder + the only actions on this page. */}
      <Callout tone="warning" icon={<ShieldAlert className="mt-1 h-4 w-4 shrink-0 opacity-80" aria-hidden />} title="الصورة لوحدها مش دليل — لازم تتأكد من وصول التحويل فعليًا في سجل محفظة فودافون كاش قبل الموافقة">
        الصور ممكن تتزوّر أو تتكرر. التنبيهات تحت للتحقيق بس — مش بتوافق ولا بترفض لوحدها. القرار قرارك بعد ما تشوف السجل الفعلي.
      </Callout>

      {isOpen ? (
        <section aria-label="قرار المراجعة" className={cn(cardBase, "card-sheen flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
          <div className="flex items-center gap-3">
            <HueDot hue="violet" icon={<Wallet />} />
            <div>
              <p className="text-xs text-muted-foreground">المبلغ المطلوب بالظبط</p>
              <p className="text-lg font-semibold leading-tight tabular-nums text-foreground">{formatEgp(order.amountMinor)}</p>
            </div>
          </div>
          <PaymentReviewActions orderId={order.id} status={order.status} expectedAmountMinor={order.amountMinor} reference={order.reference} onDone={() => mutate()} />
        </section>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-5">
          {hasFlags ? (
            <Panel title={<span className="flex items-center gap-2"><HueDot hue="coral" icon={<AlertTriangle />} size="xs" /> تنبيهات محتاجة تحقيق</span>} className="border-[#f6cdd6]">
              <div className="space-y-3 text-[0.8125rem]">
                <FlagBadges flags={order.flags} />
                {investigation.duplicateScreenshot ? (
                  <p className="flex items-center gap-2 text-[#7c1530]">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> نفس الصورة (نفس البصمة) اترفعت على طلب تاني.
                  </p>
                ) : null}
                {investigation.duplicateReference ? (
                  <p className="flex items-center gap-2 text-[#7c1530]">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> رقم العملية اللي كتبه العميل اتكتب على طلب تاني.
                  </p>
                ) : null}
                {investigation.relatedOrderIds.length > 0 ? (
                  <div>
                    <p className="mb-1 font-medium text-foreground">طلبات مرتبطة:</p>
                    <ul className="flex flex-wrap gap-2">
                      {investigation.relatedOrderIds.map((id) => (
                        <li key={id}>
                          <Link href={`/admin/payments/${id}`} className="font-mono text-xs text-[#2B4FB5] hover:underline" dir="ltr">
                            {id}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </Panel>
          ) : null}

          <Panel
            title="إثباتات التحويل"
            description={isOpen ? "أحدث نسخة فوق. قارن كل حاجة هنا بسجل المحفظة الفعلي." : undefined}
            padded={false}
            className={isOpen && order.submissions.length > 0 ? "border-gradient border-transparent" : undefined}
          >
            {order.submissions.length === 0 ? (
              <EmptyState icon={<ImageOff />} title="العميل لسه ما رفعش أي إثبات" description="أول ما يرفع صورة التحويل هتظهر هنا للمراجعة." />
            ) : (
              <ol className="divide-y divide-border">
                {order.submissions.map((s) => {
                  const ss = SUBMISSION_STATUS[s.status] ?? { label: s.status, tone: "neutral" as const }
                  return (
                    <li key={s.id} className="p-4">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span className="text-[0.8125rem] font-semibold text-foreground">نسخة رقم {s.version}</span>
                        <StatusPill label={ss.label} tone={ss.tone} />
                        <span className="text-xs text-muted-foreground">اترفعت {formatDate(s.submittedAt)}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <ScreenshotViewer
                          orderId={order.id}
                          submissionId={s.id}
                          version={s.version}
                          deletedAt={s.screenshotDeletedAt}
                          width={s.screenshotWidth}
                          height={s.screenshotHeight}
                        />
                        <div className="space-y-3">
                          <KV
                            items={[
                              ["رقم المُرسل (حسب العميل)", <span key="s" dir="ltr" className="font-mono">{s.senderNumber || "—"}</span>],
                              ["رقم العملية (حسب العميل)", <span key="r" dir="ltr" className="font-mono">{s.customerReference || "—"}</span>],
                              ["نوع وحجم الصورة", `${s.screenshotMime} · ${formatBytes(s.screenshotBytes)}${s.screenshotWidth && s.screenshotHeight ? ` · ${s.screenshotWidth}×${s.screenshotHeight}` : ""}`],
                              ["بصمة الصورة (SHA-256)", <span key="h" dir="ltr" className="font-mono text-[0.6875rem] break-all">{s.screenshotSha256}</span>],
                              ...(s.adminNotes ? ([["ملاحظات الإدارة", s.adminNotes]] as Array<[string, string]>) : []),
                              ...(s.rejectionReason ? ([["سبب الرفض", s.rejectionReason]] as Array<[string, string]>) : []),
                            ]}
                          />
                          <div>
                            <p className="mb-1 text-xs text-muted-foreground">تنبيهات النسخة دي</p>
                            <FlagBadges flags={s.flags} />
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="تفاصيل الطلب (نسخة وقت الإنشاء)">
            <RailDetails
              items={[
                ["المبلغ المطلوب بالظبط", <span key="a" className="text-base font-semibold tabular-nums text-foreground">{formatEgp(order.amountMinor)}</span>],
                ["رقم المحفظة المستلمة (وقت الطلب)", <span key="d" dir="ltr" className="font-mono">{order.destinationNumberSnapshot || "—"}</span>],
                ["اسم المستلم", order.recipientNameSnapshot || "—"],
                ["المنتج", snapshotName(order.itemSnapshot) ?? (KIND_LABELS[order.kind] ?? order.kind)],
                [order.kind === "COURSE" ? "كريدت مع الكورس" : "كريدت الباقة", formatNumber(order.kind === "COURSE" ? order.includedCourseCredits : order.creditsQuantity)],
                ["اتعمل", formatDate(order.createdAt)],
                ["ينتهي", formatDate(order.expiresAt)],
                ["عدد مرات رفع الإثبات", formatNumber(order.submissionCount)],
                ...(order.reviewedAt ? ([["آخر مراجعة", formatDate(order.reviewedAt)]] as Array<[string, string]>) : []),
                ...(order.fulfilledAt ? ([["اتفعّل", formatDate(order.fulfilledAt)]] as Array<[string, string]>) : []),
                ...(order.verifiedAmountMinor !== null ? ([["المبلغ المتحقق منه", formatEgp(order.verifiedAmountMinor)]] as Array<[string, string]>) : []),
                ...(order.verifiedExternalReference ? ([["رقم العملية المتحقق منه", order.verifiedExternalReference]] as Array<[string, string]>) : []),
                ...(order.rejectionReason ? ([["سبب الرفض", order.rejectionReason]] as Array<[string, string]>) : []),
                ...(order.infoRequest ? ([["المعلومات المطلوبة", order.infoRequest]] as Array<[string, string]>) : []),
              ]}
            />
            <div className="mt-3 border-t border-border pt-3">
              <JsonDetails value={order.itemSnapshot} summary="بيانات المنتج المحفوظة مع الطلب" />
            </div>
          </Panel>

          <Panel title="العميل">
            {user ? (
              <>
                <RailDetails
                  items={[
                    ["الاسم", user.name ?? "—"],
                    ["الإيميل", <span key="e" dir="ltr">{user.email}</span>],
                    ["مسجّل من", formatDate(user.createdAt, false)],
                  ]}
                />
                <Link href={`/admin/users/${user.id}`} className="mt-3 inline-flex items-center gap-0.5 text-[0.8125rem] font-medium text-foreground hover:underline">
                  افتح ملف العميل والمحفظة <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </>
            ) : (
              <p className="text-[0.8125rem] text-muted-foreground">المستخدم مش موجود.</p>
            )}
          </Panel>
        </div>
      </div>
    </Page>
  )
}
