"use client"

import { useState } from "react"
import { toast } from "sonner"
import { CheckCircle2, HelpCircle, XCircle } from "lucide-react"
import { api, ApiError } from "@/lib/client/api"
import { formatEgp } from "@/lib/client/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ConfirmDialog, errorMessage, Field, parseEgpToMinor, useBusy } from "./shared"

type ChecklistKey = "checkedWalletHistory" | "amountMatches" | "destinationMatches" | "senderOrReferenceChecked" | "notPreviouslyUsed"

const CHECKLIST: Array<{ key: ChecklistKey; label: string }> = [
  { key: "checkedWalletHistory", label: "فتحت سجل محفظة فودافون كاش (أو رسالة SMS الرسمية) وشفت التحويل الوارد بنفسي" },
  { key: "amountMatches", label: "المبلغ اللي وصل فعلًا مطابق للمبلغ المطلوب بالظبط" },
  { key: "destinationMatches", label: "التحويل وصل على رقم المحفظة المسجّل في الطلب ده" },
  { key: "senderOrReferenceChecked", label: "راجعت رقم المُرسل و/أو رقم العملية مع سجل المحفظة" },
  { key: "notPreviouslyUsed", label: "التحويل ده ما اتحسبش قبل كده على طلب تاني" },
]

const EMPTY_CHECKLIST: Record<ChecklistKey, boolean> = {
  checkedWalletHistory: false,
  amountMatches: false,
  destinationMatches: false,
  senderOrReferenceChecked: false,
  notPreviouslyUsed: false,
}

const ERROR_HINTS: Record<string, string> = {
  AMOUNT_MISMATCH: "المبلغ اللي وصل مش مطابق. اطلب معلومات إضافية أو ارفض مع ذكر السبب.",
  ALREADY_PROCESSED: "الطلب ده اتراجع بالفعل (ممكن من أدمن تاني). حدّث الصفحة.",
  DUPLICATE_REFERENCE: "رقم العملية ده متسجّل على طلب تاني — محتاج تحقيق يدوي قبل أي موافقة.",
  INVALID_TRANSITION: "حالة الطلب اتغيرت ومينفعش الإجراء ده دلوقتي. حدّث الصفحة.",
}

function toastError(e: unknown) {
  if (e instanceof ApiError && ERROR_HINTS[e.code]) toast.error(e.message || ERROR_HINTS[e.code], { description: e.message ? ERROR_HINTS[e.code] : undefined })
  else toast.error(errorMessage(e))
}

export function PaymentReviewActions({
  orderId,
  status,
  expectedAmountMinor,
  reference,
  onDone,
}: {
  orderId: string
  status: string
  expectedAmountMinor: number
  reference: string
  onDone: () => void
}) {
  const { busy, run } = useBusy()
  const [dialog, setDialog] = useState<null | "approve" | "reject" | "info">(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Approve state
  const [checklist, setChecklist] = useState(EMPTY_CHECKLIST)
  const [amount, setAmount] = useState("")
  const [extRef, setExtRef] = useState("")
  const [note, setNote] = useState("")
  const [approveErrors, setApproveErrors] = useState<{ amount?: string; checklist?: string }>({})

  // Reject / info state
  const [reason, setReason] = useState("")
  const [rejectNote, setRejectNote] = useState("")
  const [infoMsg, setInfoMsg] = useState("")
  const [textError, setTextError] = useState<string | null>(null)

  const canApprove = status === "PENDING_REVIEW"
  const canReject = status === "PENDING_REVIEW" || status === "NEEDS_INFO"
  const canInfo = status === "PENDING_REVIEW"
  if (!canApprove && !canReject && !canInfo) return null

  const amountMinor = parseEgpToMinor(amount)
  const allChecked = CHECKLIST.every((c) => checklist[c.key])

  function openDialog(d: "approve" | "reject" | "info") {
    setTextError(null)
    setApproveErrors({})
    setDialog(d)
  }

  function validateApprove() {
    const errs: { amount?: string; checklist?: string } = {}
    if (!allChecked) errs.checklist = "لازم تأكد كل بنود التحقق قبل الموافقة."
    if (amountMinor === null) errs.amount = "اكتب المبلغ اللي وصل فعلًا بالجنيه (رقم موجب، لحد خانتين عشريتين)."
    else if (amountMinor !== expectedAmountMinor)
      errs.amount = `المبلغ ده (${formatEgp(amountMinor)}) مش مطابق للمطلوب (${formatEgp(expectedAmountMinor)}). متوافقش — اطلب معلومات أو ارفض.`
    setApproveErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function submit(action: "APPROVE" | "REJECT" | "REQUEST_INFO", data: Record<string, unknown>, success: string) {
    await run(async () => {
      try {
        await api(`/api/admin/payments/${orderId}`, { method: "POST", body: { action, data } })
        toast.success(success)
        setConfirmOpen(false)
        setDialog(null)
        onDone()
      } catch (e) {
        toastError(e)
        setConfirmOpen(false)
        if (e instanceof ApiError && (e.code === "ALREADY_PROCESSED" || e.code === "INVALID_TRANSITION")) {
          setDialog(null)
          onDone()
        }
      }
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canApprove ? (
        <Button onClick={() => openDialog("approve")} disabled={busy}>
          <CheckCircle2 aria-hidden /> موافقة بعد التحقق
        </Button>
      ) : null}
      {canInfo ? (
        <Button variant="outline" onClick={() => openDialog("info")} disabled={busy}>
          <HelpCircle aria-hidden /> طلب معلومات إضافية
        </Button>
      ) : null}
      {canReject ? (
        <Button variant="outline" onClick={() => openDialog("reject")} disabled={busy} className="text-rose-300 hover:text-rose-200">
          <XCircle aria-hidden /> رفض
        </Button>
      ) : null}

      {/* APPROVE */}
      <Dialog open={dialog === "approve"} onOpenChange={(o) => !busy && setDialog(o ? "approve" : null)}>
        <DialogContent dir="rtl" className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle>الموافقة على الطلب {reference}</DialogTitle>
            <DialogDescription>
              الموافقة بتضيف الكريدت/الكورس للعميل فورًا ومش بترجع. الصورة لوحدها مش دليل — وافق بس لو شفت التحويل في المحفظة بنفسك.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (validateApprove()) setConfirmOpen(true)
            }}
          >
            <fieldset className="space-y-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 p-3" aria-describedby={approveErrors.checklist ? "checklist-err" : undefined}>
              <legend className="px-1 text-[0.8125rem] font-semibold text-amber-100">بنود التحقق (كلها مطلوبة)</legend>
              {CHECKLIST.map((c) => (
                <div key={c.key} className="flex items-start gap-2">
                  <Checkbox
                    id={`chk-${c.key}`}
                    checked={checklist[c.key]}
                    aria-invalid={!!approveErrors.checklist && !checklist[c.key]}
                    onCheckedChange={(v) => setChecklist((s) => ({ ...s, [c.key]: v === true }))}
                    className="mt-0.5 bg-card"
                  />
                  <Label htmlFor={`chk-${c.key}`} className="text-[0.8125rem] leading-snug font-normal text-foreground">
                    {c.label}
                  </Label>
                </div>
              ))}
              {approveErrors.checklist ? (
                <p id="checklist-err" className="text-xs font-medium text-rose-400">{approveErrors.checklist}</p>
              ) : null}
            </fieldset>

            <Field label="المبلغ اللي وصل فعلًا (جنيه)" required error={approveErrors.amount} hint={`المطلوب: ${formatEgp(expectedAmountMinor)}`}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} placeholder="0.00" />
              )}
            </Field>

            <Field label="رقم العملية في سجل المحفظة (اختياري)" hint="لو موجود، بيتسجّل ومينفعش يتكرر على طلب تاني.">
              {({ id, describedBy }) => <Input id={id} dir="ltr" maxLength={64} value={extRef} onChange={(e) => setExtRef(e.target.value)} aria-describedby={describedBy} />}
            </Field>

            <Field label="ملاحظة داخلية (اختياري)">
              {({ id }) => <Textarea id={id} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} rows={2} />}
            </Field>

            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" disabled={busy}>
                متابعة للتأكيد
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>
                إلغاء
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        busy={busy}
        title="تأكيد نهائي للموافقة"
        confirmLabel="أيوه، وافق وفعّل الطلب"
        description={
          <div className="space-y-2">
            <p>
              هتوافق على الطلب <span dir="ltr" className="font-mono">{reference}</span> بمبلغ <strong>{amountMinor !== null ? formatEgp(amountMinor) : "—"}</strong>.
            </p>
            <p>العميل هياخد اللي دفع تمنه فورًا، والإجراء ده مش بيترجع إلا بتعديل رصيد يدوي موثّق.</p>
          </div>
        }
        onConfirm={() =>
          void submit(
            "APPROVE",
            {
              verifiedAmountMinor: amountMinor,
              verifiedExternalReference: extRef.trim() || undefined,
              note: note.trim() || undefined,
              checklist: { checkedWalletHistory: true, amountMatches: true, destinationMatches: true, senderOrReferenceChecked: true, notPreviouslyUsed: true },
            },
            "الطلب اتوافق عليه واتفعّل",
          )
        }
      />

      {/* REJECT */}
      <Dialog open={dialog === "reject"} onOpenChange={(o) => !busy && setDialog(o ? "reject" : null)}>
        <DialogContent dir="rtl" className="sm:max-w-lg">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle>رفض الطلب {reference}</DialogTitle>
            <DialogDescription>السبب هيوصل للعميل، ويقدر يرفع إثبات جديد بعدها.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (reason.trim().length < 3) {
                setTextError("اكتب سبب واضح (3 حروف على الأقل).")
                return
              }
              void submit("REJECT", { reason: reason.trim(), note: rejectNote.trim() || undefined }, "الطلب اترفض")
            }}
          >
            <Field label="سبب الرفض (هيظهر للعميل)" required error={textError}>
              {({ id, describedBy, invalid }) => (
                <Textarea id={id} required maxLength={500} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} placeholder="مثال: التحويل ما وصلش على المحفظة لحد دلوقتي" />
              )}
            </Field>
            <Field label="ملاحظة داخلية (اختياري)">
              {({ id }) => <Textarea id={id} maxLength={1000} rows={2} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />}
            </Field>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" variant="destructive" disabled={busy}>
                {busy ? "جاري التنفيذ..." : "تأكيد الرفض"}
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>
                إلغاء
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* REQUEST INFO */}
      <Dialog open={dialog === "info"} onOpenChange={(o) => !busy && setDialog(o ? "info" : null)}>
        <DialogContent dir="rtl" className="sm:max-w-lg">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle>طلب معلومات إضافية</DialogTitle>
            <DialogDescription>الرسالة هتوصل للعميل والطلب هيتحول لـ«محتاجين معلومات إضافية».</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (infoMsg.trim().length < 3) {
                setTextError("اكتب الرسالة (3 حروف على الأقل).")
                return
              }
              void submit("REQUEST_INFO", { message: infoMsg.trim() }, "اتبعت طلب المعلومات للعميل")
            }}
          >
            <Field label="الرسالة للعميل" required error={textError}>
              {({ id, describedBy, invalid }) => (
                <Textarea id={id} required maxLength={500} rows={3} value={infoMsg} onChange={(e) => setInfoMsg(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} placeholder="مثال: ابعت رقم المحفظة اللي حوّلت منها ووقت التحويل" />
              )}
            </Field>
            <DialogFooter className="gap-2 sm:justify-start">
              <Button type="submit" disabled={busy}>
                {busy ? "جاري الإرسال..." : "ابعت"}
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>
                إلغاء
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
