"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { AlertTriangle, Ban, CheckCircle2, CreditCard, GraduationCap, Lock, ReceiptText, RotateCcw, Search, Users, Wallet } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber, JOB_STATUS, ORDER_STATUS, TX_TYPE } from "@/lib/client/format"
import { Callout, DataTable, EmptyState, ErrorState, KpiCard, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ConfirmDialog, errorMessage, Field, initialsOf, KIND_LABELS, parseIntStrict, RailDetails, useBusy } from "@/components/admin-app/shared"
import { ACCOUNT_STATUS, ROLE_LABELS } from "@/components/admin-app/labels"

const BACK = { href: "/admin/users", label: "المستخدمين والدعم" }

interface UserDetail {
  user: { id: string; name: string | null; email: string; role: string; accountStatus: string | null; createdAt: string; primaryIntent: string | null }
  reconcile: { consistent: boolean; walletAvailable: number; walletReserved: number; ledgerAvailable: number; ledgerReserved: number }
  ledger: Array<{ id: string; type: string; amount: number; reservedDelta: number; availableAfter: number; reservedAfter: number; reason: string | null; referenceType: string | null; referenceId: string | null; createdAt: string }>
  orders: Array<{ id: string; reference: string; kind: string; status: string; amountMinor: number; createdAt: string }>
  jobs: Array<{ id: string; status: string; requestedCount: number; fulfilledCount: number; actualCharged: number; createdAt: string }>
  enrollments: Array<{ id: string; courseId: string; status: string; source: string; orderId: string | null; createdAt: string }>
}

type ActionKind = "adjust" | "status" | "grant" | "revoke"

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data, error, isLoading, mutate } = useSWR<UserDetail>(id ? `/api/admin/users/${id}` : null, fetcher)
  const { busy, run } = useBusy()

  const [dialog, setDialog] = useState<ActionKind | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [orderId, setOrderId] = useState("")
  const [errors, setErrors] = useState<{ amount?: string; reason?: string; orderId?: string }>({})

  if (error)
    return (
      <Page>
        <PageHeader title="ملف المستخدم" back={BACK} icon={<Users />} hue="blue" />
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      </Page>
    )
  if (isLoading || !data)
    return (
      <Page>
        <PageHeader title="ملف المستخدم" back={BACK} icon={<Users />} hue="blue" />
        <LoadingRows rows={8} />
      </Page>
    )

  const { user, reconcile, ledger, orders, jobs, enrollments } = data
  const status = user.accountStatus ?? "ACTIVE"
  const st = ACCOUNT_STATUS[status] ?? ACCOUNT_STATUS.ACTIVE
  // The course product was retired from the app; enrollments are no longer managed here.
  const course = null as { id: string; title: string } | null
  const courseEnrollment = course ? enrollments.find((e) => e.courseId === course.id) : undefined
  const hasCourse = courseEnrollment?.status === "ACTIVE"
  const minReason = dialog === "adjust" ? 5 : 3

  function open(kind: ActionKind) {
    setAmount("")
    setReason("")
    setOrderId("")
    setErrors({})
    setDialog(kind)
  }

  function validate() {
    const errs: typeof errors = {}
    if (dialog === "adjust") {
      const n = parseIntStrict(amount, { signed: true })
      if (n === null || n === 0 || Math.abs(n) > 1_000_000) errs.amount = "اكتب رقم صحيح غير الصفر (موجب للإضافة، سالب للخصم)، لحد ١,٠٠٠,٠٠٠."
      if (orderId.trim() && !/^[a-f0-9]{24}$/.test(orderId.trim())) errs.orderId = "معرّف الطلب لازم يكون ٢٤ حرف (hex). اختاره من جدول الطلبات."
    }
    if (reason.trim().length < minReason) errs.reason = `السبب مطلوب (${minReason} حروف على الأقل).`
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function execute() {
    if (!dialog) return
    const r = reason.trim()
    let body: Record<string, unknown>
    let success: string
    if (dialog === "adjust") {
      body = { action: "ADJUST_CREDITS", amount: parseIntStrict(amount, { signed: true }), reason: r, ...(orderId.trim() ? { orderId: orderId.trim() } : {}) }
      success = "اتسجّل تعديل الرصيد في السجل"
    } else if (dialog === "status") {
      body = { action: "SET_STATUS", status: status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED", reason: r }
      success = status === "SUSPENDED" ? "الحساب اتفعّل تاني" : "الحساب اتعلّق"
    } else {
      if (!course) return
      body = { action: dialog === "grant" ? "GRANT_COURSE" : "REVOKE_COURSE", courseId: course.id, reason: r }
      success = dialog === "grant" ? "اتفتح الكورس للمستخدم" : "اتسحب الوصول للكورس"
    }
    await run(async () => {
      try {
        await api(`/api/admin/users/${user.id}`, { method: "POST", body })
        toast.success(success)
        setConfirm(false)
        setDialog(null)
        await mutate()
      } catch (e) {
        setConfirm(false)
        toast.error(errorMessage(e))
      }
    })
  }

  const adjustN = parseIntStrict(amount, { signed: true })
  const dialogMeta: Record<ActionKind, { title: string; description: string; confirmTitle: string; confirmBody: string; destructive?: boolean }> = {
    adjust: {
      title: "تعديل رصيد الكريدت",
      description: "التعديل بيتسجّل كحركة جديدة في سجل الكريدت — مفيش حاجة بتتمسح أو بتتعدّل في الحركات القديمة. استخدم رقم سالب للخصم.",
      confirmTitle: "تأكيد تعديل الرصيد",
      confirmBody: adjustN ? `هتسجّل حركة ${adjustN > 0 ? "إضافة" : "خصم"} ${formatNumber(Math.abs(adjustN))} كريدت للمستخدم ${user.email}.` : "",
      destructive: (adjustN ?? 0) < 0,
    },
    status: {
      title: status === "SUSPENDED" ? "إعادة تفعيل الحساب" : "تعليق الحساب",
      description: status === "SUSPENDED" ? "المستخدم هيقدر يدخل ويستخدم المنصة تاني." : "المستخدم مش هيقدر يعمل بحث أو يشتري لحد ما تفعّله تاني. الرصيد مش هيتلمس.",
      confirmTitle: status === "SUSPENDED" ? "تأكيد إعادة التفعيل" : "تأكيد تعليق الحساب",
      confirmBody: `الحساب: ${user.email}`,
      destructive: status !== "SUSPENDED",
    },
    grant: {
      title: "فتح الكورس للمستخدم",
      description: "المنحة دي بتفتح محتوى الكورس بس — مش بتضيف أي كريدت. لو محتاج كريدت استخدم تعديل الرصيد.",
      confirmTitle: "تأكيد فتح الكورس",
      confirmBody: `هتفتح «${course?.title ?? "الكورس"}» للمستخدم ${user.email} من غير دفع.`,
    },
    revoke: {
      title: "سحب الوصول للكورس",
      description: "المستخدم مش هيقدر يفتح الكورس. الكريدت اللي اتضاف قبل كده مش بيتسحب تلقائي.",
      confirmTitle: "تأكيد سحب الكورس",
      confirmBody: `هتسحب «${course?.title ?? "الكورس"}» من ${user.email}.`,
      destructive: true,
    },
  }
  const meta = dialog ? dialogMeta[dialog] : null

  return (
    <Page>
      <PageHeader
        back={BACK}
        icon={<span className="text-[0.8125rem] font-semibold">{initialsOf(user.name, user.email)}</span>}
        hue="blue"
        title={
          <span className="inline-flex flex-wrap items-center gap-2.5">
            <span>{user.name || user.email}</span>
            <StatusPill label={st.label} tone={st.tone} />
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span>{ROLE_LABELS[user.role] ?? user.role}</span>
            <span aria-hidden>·</span>
            <span dir="ltr">{user.email}</span>
          </span>
        }
        actions={
          <>
            <Button onClick={() => open("adjust")}>
              <Wallet aria-hidden /> تعديل الرصيد
            </Button>
            {course ? (
              hasCourse ? (
                <Button variant="outline" onClick={() => open("revoke")}>
                  <GraduationCap aria-hidden /> سحب الكورس
                </Button>
              ) : (
                <Button variant="outline" onClick={() => open("grant")}>
                  <GraduationCap aria-hidden /> فتح الكورس
                </Button>
              )
            ) : null}
            <span aria-hidden className="mx-0.5 hidden h-5 w-px bg-border sm:block" />
            <Button variant="outline" className={status === "SUSPENDED" ? undefined : "text-rose-700 hover:text-rose-800"} onClick={() => open("status")}>
              {status === "SUSPENDED" ? <RotateCcw aria-hidden /> : <Ban aria-hidden />}
              {status === "SUSPENDED" ? "إعادة تفعيل" : "تعليق الحساب"}
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="رصيد متاح" value={formatNumber(reconcile.walletAvailable)} hue="emerald" icon={<Wallet />} hint="كريدت" />
        <KpiCard label="محجوز لعمليات شغالة" value={formatNumber(reconcile.walletReserved)} hue="amber" icon={<Lock />} hint="كريدت" />
        <KpiCard
          label="مطابقة المحفظة للسجل"
          value={reconcile.consistent ? "مطابقة" : "مش مطابقة"}
          hue={reconcile.consistent ? "teal" : "coral"}
          icon={reconcile.consistent ? <CheckCircle2 /> : <AlertTriangle />}
          hint={reconcile.consistent ? "رصيد المحفظة = مجموع الحركات" : "راجع السجل قبل أي تعديل"}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <Panel title="سجل الكريدت" description="آخر ٥٠ حركة. السجل ثابت ومش بيتعدّل." padded={ledger.length > 0}>
            {ledger.length === 0 ? (
              <EmptyState icon={<ReceiptText />} title="مفيش حركات كريدت" description="أي شحن أو خصم أو تعديل هيتسجّل هنا." />
            ) : (
              <DataTable
                className="-mb-4"
                caption="سجل الكريدت"
                head={["التاريخ", "النوع", <span key="a" className="block text-end">المبلغ</span>, <span key="r" className="block text-end">تغيير المحجوز</span>, <span key="v" className="block text-end">المتاح بعدها</span>, "السبب / المرجع"]}
              >
                {ledger.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(t.createdAt)}</td>
                    <td className="text-foreground">{TX_TYPE[t.type] ?? t.type}</td>
                    <td className={t.amount < 0 ? "text-end font-medium tabular-nums text-rose-700" : "text-end font-medium tabular-nums text-emerald-700"}>
                      <span dir="ltr">
                        {t.amount > 0 ? "+" : ""}
                        {t.amount}
                      </span>
                    </td>
                    <td className="text-end tabular-nums text-muted-foreground">
                      <span dir="ltr">{t.reservedDelta || "—"}</span>
                    </td>
                    <td className="text-end tabular-nums">{formatNumber(t.availableAfter)}</td>
                    <td className="max-w-xs text-xs text-muted-foreground">
                      {t.reason ?? ""}
                      {t.referenceType ? (
                        <span className="block font-mono" dir="ltr">
                          {t.referenceType}:{t.referenceId}
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </DataTable>
            )}
          </Panel>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel title="طلبات الدفع" description="آخر ٢٠ طلب" padded={false}>
              {orders.length === 0 ? (
                <EmptyState icon={<CreditCard />} title="مفيش طلبات دفع" />
              ) : (
                <ul className="divide-y divide-border text-[0.8125rem]">
                  {orders.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 hover:bg-[#fafaf9]">
                      <div className="min-w-0">
                        <Link href={`/admin/payments/${o.id}`} className="font-mono font-medium text-[#4338ca] hover:underline" dir="ltr">
                          {o.reference}
                        </Link>
                        <span className="mx-2 text-xs text-muted-foreground">
                          {KIND_LABELS[o.kind] ?? o.kind} · {formatDate(o.createdAt, false)}
                        </span>
                        <span className="block font-mono text-[0.625rem] text-[#9b9b96]" dir="ltr">
                          {o.id}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium tabular-nums">{formatEgp(o.amountMinor)}</span>
                        <StatusPill label={ORDER_STATUS[o.status]?.label ?? o.status} tone={ORDER_STATUS[o.status]?.tone ?? "neutral"} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="عمليات البحث" description="آخر ٢٠ عملية" padded={false}>
              {jobs.length === 0 ? (
                <EmptyState icon={<Search />} title="مفيش عمليات بحث" />
              ) : (
                <ul className="divide-y divide-border text-[0.8125rem]">
                  {jobs.map((j) => (
                    <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 hover:bg-[#fafaf9]">
                      <div className="min-w-0">
                        <Link href={`/admin/jobs/${j.id}`} className="font-mono text-xs text-[#4338ca] hover:underline" dir="ltr">
                          {j.id}
                        </Link>
                        <span className="mx-2 text-xs text-muted-foreground">{formatDate(j.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="tabular-nums text-muted-foreground">
                          {formatNumber(j.fulfilledCount)}/{formatNumber(j.requestedCount)} · خصم {formatNumber(j.actualCharged)}
                        </span>
                        <StatusPill label={JOB_STATUS[j.status]?.label ?? j.status} tone={JOB_STATUS[j.status]?.tone ?? "neutral"} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>

        <div className="space-y-5">
          <Panel
            title="المحفظة"
            actions={
              reconcile.consistent ? (
                <StatusPill tone="success" dot label="مطابقة للسجل" />
              ) : (
                <span role="alert">
                  <StatusPill tone="danger" dot label="مش مطابقة للسجل" />
                </span>
              )
            }
          >
            <RailDetails
              items={[
                ["متاح (المحفظة)", <span key="wa" className="tabular-nums">{formatNumber(reconcile.walletAvailable)}</span>],
                ["متاح (مجموع السجل)", <span key="la" className="tabular-nums">{formatNumber(reconcile.ledgerAvailable)}</span>],
                ["محجوز (المحفظة)", <span key="wr" className="tabular-nums">{formatNumber(reconcile.walletReserved)}</span>],
                ["محجوز (مجموع السجل)", <span key="lr" className="tabular-nums">{formatNumber(reconcile.ledgerReserved)}</span>],
              ]}
            />
            {!reconcile.consistent ? (
              <div className="mt-3">
                <Callout tone="danger">رصيد المحفظة مختلف عن مجموع الحركات. متعدّلش يدوي قبل ما تراجع السجل وتبلّغ الفريق التقني.</Callout>
              </div>
            ) : null}
          </Panel>

          <Panel title="الملف">
            <RailDetails
              items={[
                ["الإيميل", <span key="e" dir="ltr">{user.email}</span>],
                ["الاسم", user.name ?? "—"],
                ["مسجّل من", formatDate(user.createdAt)],
                ["نوع الاستخدام", user.primaryIntent === "BUSINESS" ? "شركات" : user.primaryIntent === "INDIVIDUAL" ? "أفراد" : "—"],
              ]}
            />
          </Panel>

        </div>
      </div>

      <Dialog open={!!dialog && !confirm} onOpenChange={(o) => !busy && !o && setDialog(null)}>
        <DialogContent dir="rtl" className="sm:max-w-lg">
          {meta ? (
            <>
              <DialogHeader className="text-right sm:text-right">
                <DialogTitle>{meta.title}</DialogTitle>
                <DialogDescription>{meta.description}</DialogDescription>
              </DialogHeader>
              <form
                className="space-y-4"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  if (validate()) setConfirm(true)
                }}
              >
                {dialog === "adjust" ? (
                  <>
                    <Field label="عدد الكريدت (+ إضافة / − خصم)" required error={errors.amount} hint="مثال: 50 أو ‎-20">
                      {({ id: fid, describedBy, invalid }) => (
                        <Input id={fid} dir="ltr" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />
                      )}
                    </Field>
                    <Field label="معرّف الطلب المرتبط (اختياري)" error={errors.orderId} hint="لو التعديل بسبب طلب دفع معيّن.">
                      {({ id: fid, describedBy, invalid }) => (
                        <Input id={fid} dir="ltr" maxLength={24} value={orderId} onChange={(e) => setOrderId(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} list="user-orders" className="font-mono text-xs" />
                      )}
                    </Field>
                    <datalist id="user-orders">
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.reference}
                        </option>
                      ))}
                    </datalist>
                  </>
                ) : null}
                <Field label="السبب" required error={errors.reason} hint="بيتسجّل في سجل التدقيق.">
                  {({ id: fid, describedBy, invalid }) => (
                    <Textarea id={fid} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />
                  )}
                </Field>
                <DialogFooter className="gap-2 sm:justify-start">
                  <Button type="submit" disabled={busy} variant={meta.destructive ? "destructive" : "default"}>
                    متابعة
                  </Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>
                    إلغاء
                  </Button>
                </DialogFooter>
              </form>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirm}
        onOpenChange={(o) => !o && setConfirm(false)}
        busy={busy}
        destructive={meta?.destructive}
        title={meta?.confirmTitle ?? ""}
        description={
          <div className="space-y-1">
            <p>{meta?.confirmBody}</p>
            <p className="text-xs text-muted-foreground">السبب: {reason.trim()}</p>
          </div>
        }
        confirmLabel="تأكيد"
        onConfirm={() => void execute()}
      />
    </Page>
  )
}
