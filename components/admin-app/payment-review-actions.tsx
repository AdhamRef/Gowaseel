"use client"

import { useId, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useSWRConfig } from "swr"
import { toast } from "sonner"
import { Check, CheckCircle2, HelpCircle, XCircle } from "lucide-react"
import { api, ApiError } from "@/lib/client/api"
import { formatEgp } from "@/lib/client/format"
import { cardBase } from "@/components/kit"
import { stageButton } from "@/components/kit/stage"
import { ActionBar } from "@/components/kit/action-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog"
import { cn } from "@/lib/utils"
import {
  CHECKLIST,
  EMPTY_CHECKLIST,
  INFO_PRESETS,
  REJECT_PRESETS,
  afterDecisionHref,
  applyPreset,
  approveErrors,
  approvePayload,
  counted,
  markAmountMatched,
  remainingChecks,
  type ApproveDraft,
  type PresetReason,
} from "./queue-logic"
import { ConfirmDialog, errorMessage, Field, parseEgpToMinor, useBusy } from "./shared"
import { CopyValue } from "./table-helpers"

const ERROR_HINTS: Record<string, string> = {
  AMOUNT_MISMATCH: "المبلغ اللي وصل مش مطابق. اطلب معلومات أو ارفض مع ذكر السبب.",
  ALREADY_PROCESSED: "الطلب ده اتراجع قبل كده (ممكن من أدمن تاني).",
  DUPLICATE_REFERENCE: "رقم العملية ده متسجّل على طلب تاني. راجعه بنفسك قبل أي موافقة.",
  INVALID_TRANSITION: "حالة الطلب اتغيرت، والإجراء ده مش متاح دلوقتي.",
}

function toastError(e: unknown) {
  if (e instanceof ApiError && ERROR_HINTS[e.code]) toast.error(e.message || ERROR_HINTS[e.code], { description: e.message ? ERROR_HINTS[e.code] : undefined, ...TOAST_PLACE })
  else toast.error(errorMessage(e), TOAST_PLACE)
}

/** The decision buttons sit at the bottom at every size, so messages go to the top and never cover the next one. */
const TOAST_PLACE = { position: "top-center" } as const

const EMPTY_DRAFT: ApproveDraft = { checklist: EMPTY_CHECKLIST, matched: false, typedMinor: null, externalReference: "", note: "" }

interface DecisionProps {
  orderId: string
  status: string
  expectedAmountMinor: number
  reference: string
  senderNumber?: string | null
  customerReference?: string | null
  destinationNumber?: string | null
  /** Flags raised on the order: repeated next to the button so they are never missed. */
  warning?: ReactNode
  /** Refetch this order (after a conflict with another admin). */
  onStale: () => void
}

/**
 * The only decisions on a payment. Desktop: a sticky panel beside the proof.
 * Below 1024px: a bottom bar that opens the same panel as a drawer.
 * Give it a `key` of order + proof version, so ticks never carry over to
 * another order or to a newer picture.
 */
export function PaymentDecision(props: DecisionProps) {
  const { orderId, status, expectedAmountMinor, reference, onStale } = props
  const router = useRouter()
  const { mutate } = useSWRConfig()
  const { busy, run } = useBusy()
  const [draft, setDraft] = useState<ApproveDraft>(EMPTY_DRAFT)
  const [amountText, setAmountText] = useState("")
  const [errors, setErrors] = useState<{ amount?: string; checklist?: string }>({})
  const [drawer, setDrawer] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [dialog, setDialog] = useState<null | "reject" | "info">(null)

  const canApprove = status === "PENDING_REVIEW"
  const canReject = canApprove || status === "NEEDS_INFO"
  if (!canReject) return null

  function patch(next: ApproveDraft) {
    setDraft(next)
    // Once an attempt failed, the messages follow every change.
    if (errors.amount || errors.checklist) setErrors(approveErrors(next, expectedAmountMinor))
  }

  function tryApprove() {
    const e = approveErrors(draft, expectedAmountMinor)
    setErrors(e)
    if (!e.amount && !e.checklist) setConfirm(true)
  }

  async function submit(action: "APPROVE" | "REJECT" | "REQUEST_INFO", data: Record<string, unknown>, success: string) {
    await run(async () => {
      try {
        const r = await api<{ nextPendingOrderId: string | null }>(`/api/admin/payments/${orderId}`, { method: "POST", body: { action, data } })
        const next = afterDecisionHref(r.nextPendingOrderId, orderId)
        toast.success(success, { description: next.endsWith(orderId) || next === "/admin/payments" ? "مفيش تحويلات تانية مستنياك." : "ده الطلب اللي بعده.", ...TOAST_PLACE })
        setConfirm(false)
        setDrawer(false)
        setDialog(null)
        router.push(next)
        // Inbox, sidebar badge and this order all changed.
        void mutate((k) => typeof k === "string" && (k.startsWith("/api/admin/payments") || k === "/api/admin/overview" || k === "/api/admin/dashboard" || k === "/api/me"))
      } catch (e) {
        toastError(e)
        setConfirm(false)
        if (e instanceof ApiError && (e.code === "ALREADY_PROCESSED" || e.code === "INVALID_TRANSITION")) {
          setDialog(null)
          setDrawer(false)
          onStale()
        }
      }
    })
  }

  const openDialog = (d: "reject" | "info") => {
    setDrawer(false)
    setDialog(d)
  }

  const body = (
    <DecisionBody
      {...props}
      draft={draft}
      amountText={amountText}
      errors={errors}
      busy={busy}
      canApprove={canApprove}
      onDraft={patch}
      onAmountText={(t) => {
        setAmountText(t)
        patch({ ...draft, matched: false, typedMinor: t.trim() ? parseEgpToMinor(t) : null })
      }}
      onMatched={() => {
        setAmountText("")
        patch(markAmountMatched(draft))
      }}
      onApprove={tryApprove}
      onReject={() => openDialog("reject")}
      onInfo={() => openDialog("info")}
    />
  )

  return (
    <>
      <section aria-label="قرار المراجعة" className={cn(cardBase, "hidden p-6 lg:sticky lg:top-6 lg:block")}>
        {body}
      </section>

      <ActionBar className="md:block lg:hidden" label="المبلغ المطلوب" value={formatEgp(expectedAmountMinor)}>
        <Button size="xl" onClick={() => setDrawer(true)}>
          {canApprove ? "راجع وقرّر" : "خد قرار"}
        </Button>
      </ActionBar>
      <Drawer open={drawer} onOpenChange={(o) => !busy && setDrawer(o)}>
        <DrawerContent className="lg:hidden">
          <DrawerHeader className="pb-0">
            <DrawerTitle className="sr-only">قرار المراجعة</DrawerTitle>
            <DrawerDescription className="sr-only">أكّد المبلغ وبنود التحقق، وبعدها وافق أو اطلب معلومات أو ارفض.</DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-1 pt-2">{drawer ? body : null}</div>
        </DrawerContent>
      </Drawer>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        busy={busy}
        approve
        title={`توافق على ${formatEgp(expectedAmountMinor)}؟`}
        confirmLabel="أيوه، وافق"
        description={
          <p>
            طلب <span dir="ltr" className="num font-semibold text-foreground">{reference}</span> هيتفعّل للعميل فورًا، والموافقة مش بترجع.
          </p>
        }
        onConfirm={() => void submit("APPROVE", approvePayload(draft), "الطلب اتقبل واتفعّل للعميل")}
      />

      <ReasonDialog
        open={dialog === "info"}
        onClose={() => setDialog(null)}
        busy={busy}
        title="تطلب إيه من العميل؟"
        description="الرسالة هتوصله زي ما هي، والطلب هيستنى رده."
        label="الرسالة للعميل"
        presets={INFO_PRESETS}
        submitLabel="ابعت الطلب للعميل"
        onSubmit={(message) => void submit("REQUEST_INFO", { message }, "طلبك وصل للعميل")}
      />
      <ReasonDialog
        open={dialog === "reject"}
        onClose={() => setDialog(null)}
        busy={busy}
        destructive
        withNote
        title="ترفض التحويل ده؟"
        description="السبب هيوصل للعميل زي ما هو، ويقدر يرفع صورة جديدة بعدها."
        label="سبب الرفض"
        presets={REJECT_PRESETS}
        submitLabel="ارفض التحويل"
        onSubmit={(reason, note) => void submit("REJECT", { reason, note }, "التحويل اترفض والسبب وصل للعميل")}
      />
    </>
  )
}

function DecisionBody({
  expectedAmountMinor,
  senderNumber,
  customerReference,
  destinationNumber,
  warning,
  draft,
  amountText,
  errors,
  busy,
  canApprove,
  onDraft,
  onAmountText,
  onMatched,
  onApprove,
  onReject,
  onInfo,
}: DecisionProps & {
  draft: ApproveDraft
  amountText: string
  errors: { amount?: string; checklist?: string }
  busy: boolean
  canApprove: boolean
  onDraft: (d: ApproveDraft) => void
  onAmountText: (t: string) => void
  onMatched: () => void
  onApprove: () => void
  onReject: () => void
  onInfo: () => void
}) {
  const uid = useId()
  const [manual, setManual] = useState(!!amountText)
  const left = remainingChecks(draft.checklist)
  const facts: Array<[string, string | null | undefined]> = [
    ["من رقم", senderNumber],
    ["رقم العملية", customerReference],
    ["على محفظة", destinationNumber],
  ]
  return (
    <div className="space-y-4">
      <div className="app-stage flex flex-wrap items-end justify-between gap-3 rounded-2xl p-4 lg:-mx-6 lg:-mt-6 lg:rounded-b-none lg:p-6">
        <div>
          <p className="text-meta text-white/85">لازم يكون وصل بالظبط</p>
          <p className="num mt-1 font-display text-h1 font-bold leading-none text-white">{formatEgp(expectedAmountMinor)}</p>
        </div>
        {canApprove ? (
          <Button type="button" size="lg" variant="outline" aria-pressed={draft.matched} onClick={onMatched} className={cn(stageButton, draft.matched && "bg-success-soft text-success-ink hover:bg-success-soft hover:text-success-ink")}>
            {draft.matched ? <Check aria-hidden /> : null}
            المبلغ مطابق
          </Button>
        ) : null}
      </div>

      <dl className="divide-y divide-border border-b border-border text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="flex min-h-11 items-center justify-between gap-3 lg:min-h-10">
            <dt className="shrink-0 text-muted-foreground">{k}</dt>
            <dd className="min-w-0">{v ? <CopyValue value={v} label={k} /> : <span className="text-muted-foreground">ما كتبوش</span>}</dd>
          </div>
        ))}
      </dl>

      {warning}

      {canApprove ? (
        <form
          noValidate
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            onApprove()
          }}
        >
          <div>
            {manual ? (
              <div>
                <Field label="المبلغ اللي وصل فعلًا (جنيه)">
                  {({ id }) => <Input id={id} inputMode="decimal" dir="ltr" value={amountText} onChange={(e) => onAmountText(e.target.value)} aria-invalid={!!errors.amount} aria-describedby={errors.amount ? `${uid}-amount` : undefined} className="num" />}
                </Field>
              </div>
            ) : (
              <button type="button" onClick={() => setManual(true)} className="-my-2 inline-flex min-h-11 items-center rounded-sm text-meta text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                المبلغ مختلف؟ اكتب اللي وصل
              </button>
            )}
            {errors.amount ? <p id={`${uid}-amount`} role="alert" className="mt-1.5 text-meta font-medium text-destructive-ink">{errors.amount}</p> : null}
          </div>

          <fieldset aria-describedby={errors.checklist ? `${uid}-list` : undefined}>
            <legend className="mb-1 text-sm font-semibold text-foreground">اتأكدت من إيه بنفسك؟</legend>
            {CHECKLIST.map((c) => (
              <label key={c.key} htmlFor={`${uid}-${c.key}`} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md py-2.5 text-sm lg:min-h-0 lg:py-1.5 text-foreground">
                <Checkbox
                  id={`${uid}-${c.key}`}
                  checked={draft.checklist[c.key]}
                  aria-invalid={!!errors.checklist && !draft.checklist[c.key]}
                  onCheckedChange={(v) => onDraft({ ...draft, checklist: { ...draft.checklist, [c.key]: v === true } })}
                  className="mt-0.5"
                />
                <span>{c.label}</span>
              </label>
            ))}
            {errors.checklist ? <p id={`${uid}-list`} role="alert" className="mt-1 text-meta font-medium text-destructive-ink">{errors.checklist}</p> : null}
          </fieldset>

          <details className="group">
            <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-sm text-meta text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              ضيف رقم العملية من السجل أو ملاحظة
            </summary>
            <div className="mt-2 space-y-4">
              <Field label="رقم العملية في سجل المحفظة" hint="بيتسجّل، ومينفعش يتكرر على طلب تاني.">
                {({ id, describedBy }) => <Input id={id} dir="ltr" maxLength={64} value={draft.externalReference} onChange={(e) => onDraft({ ...draft, externalReference: e.target.value })} aria-describedby={describedBy} className="num" />}
              </Field>
              <Field label="ملاحظة ليك بس">{({ id }) => <Textarea id={id} rows={2} maxLength={1000} value={draft.note} onChange={(e) => onDraft({ ...draft, note: e.target.value })} />}</Field>
            </div>
          </details>

          <div className="sticky bottom-0 -mx-1 space-y-2 bg-card px-1 pb-1 pt-2 lg:static lg:mx-0 lg:p-0">
            <Button type="submit" variant="success" size="xl" block disabled={busy}>
              <CheckCircle2 aria-hidden /> {left > 0 ? `وافق (فاضل ${counted(left, "بند", "بندين", "بنود", "بند")})` : "وافق وفعّل الطلب"}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={onInfo}>
                <HelpCircle aria-hidden /> اطلب معلومات
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={onReject} className="text-destructive-ink">
                <XCircle aria-hidden /> ارفض
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">مستنيين رد العميل. أول ما يرفع صورة جديدة، الطلب هيرجع لصندوق المراجعة.</p>
          <Button type="button" variant="outline" block disabled={busy} onClick={onReject} className="text-destructive-ink">
            <XCircle aria-hidden /> ارفض التحويل
          </Button>
        </div>
      )}
    </div>
  )
}

/** One dialog for «اطلب معلومات» and «ارفض»: ready reasons first, then free text. */
function ReasonDialog({
  open,
  onClose,
  busy,
  title,
  description,
  label,
  presets,
  submitLabel,
  destructive,
  withNote,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  busy: boolean
  title: string
  description: string
  label: string
  presets: PresetReason[]
  submitLabel: string
  destructive?: boolean
  withNote?: boolean
  onSubmit: (text: string, note?: string) => void
}) {
  const [text, setText] = useState("")
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  return (
    <ResponsiveDialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <ResponsiveDialogContent className="sm:max-w-lg">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim().length < 3) return setError("اختار سبب جاهز أو اكتب رسالة واضحة.")
            onSubmit(text.trim(), note.trim() || undefined)
          }}
        >
          <ResponsiveDialogBody className="space-y-4">
            <div role="group" aria-label="أسباب جاهزة" className="flex flex-wrap gap-2">
              {presets.map((p) => {
                const on = text.includes(p.text)
                return (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setError(null)
                      setText((c) => applyPreset(c, p.text).slice(0, 500))
                    }}
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      on ? "border-primary bg-accent text-accent-foreground" : "border-border-strong bg-card text-foreground hover:bg-canvas",
                    )}
                  >
                    {p.label}
                  </button>
                )
              })}
            </div>
            <Field label={label} required error={error}>
              {({ id, describedBy, invalid }) => <Textarea id={id} rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
            </Field>
            {withNote ? <Field label="ملاحظة ليك بس">{({ id }) => <Textarea id={id} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field> : null}
          </ResponsiveDialogBody>
          <ResponsiveDialogFooter>
            <Button type="submit" variant={destructive ? "destructive" : "default"} loading={busy}>
              {submitLabel}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              رجوع
            </Button>
          </ResponsiveDialogFooter>
        </form>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
