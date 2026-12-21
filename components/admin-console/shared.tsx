"use client"

import { useCallback, useRef, useState, type ReactNode } from "react"
import { Info, AlertTriangle, ShieldAlert } from "lucide-react"
import { ApiError } from "@/lib/client/api"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Callout, Panel, ProgressBar, StatusPill, type Tone } from "@/components/kit"
import { cn } from "@/lib/utils"

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

/** EGP amount given in pounds (not minor units). Keeps precision for tiny unit costs. */
export function egp(n: number | null | undefined) {
  if (n === null || n === undefined || Number.isNaN(n)) return "N/A"
  const abs = Math.abs(n)
  const digits = abs > 0 && abs < 1 ? 4 : 2
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n)} ج.م`
}

export function pct(n: number | null | undefined, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return "N/A"
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n)}%`
}

export function num(n: number | null | undefined, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—"
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n)
}

export function errMsg(e: unknown) {
  if (e instanceof ApiError) return e.message
  if (e instanceof Error) return e.message
  return "حصل خطأ غير متوقع"
}

/** Parse a numeric text input; returns undefined if blank/invalid. */
export function parseNum(v: string): number | undefined {
  if (v.trim() === "") return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

/* ------------------------------------------------------------------ */
/* Labels                                                              */
/* ------------------------------------------------------------------ */

export const RISK_LABELS: Record<string, string> = {
  CHANGE_PRIMARY_PROVIDER: "تغيير المصدر الأساسي لعمليات البحث الجديدة",
  CHANGE_ROUTING_MODE: "تغيير طريقة اختيار المصدر (التوجيه)",
  KILL_SWITCH_ON: "إيقاف كل عمليات البحث الجديدة فورًا",
  KILL_SWITCH_OFF: "إعادة تشغيل عمليات البحث الجديدة",
  RAISE_globalDailySpendCapEgp: "رفع السقف اليومي العام للصرف لأكتر من الضعف",
  ENABLE_PROVIDER: "تفعيل مصدر بيانات — هيبدأ يستقبل عمليات بحث جديدة وممكن يصرف فلوس",
  WIDEN_DATA_RIGHTS: "توسيع حقوق الاستخدام (EXPORT / REUSE) — لازم تكون متأكد إن شروط المصدر بتسمح بكده",
  APPROVE_RIGHTS: "اعتماد حقوق المصدر — معناه إنك راجعت شروط الاستخدام التجاري فعلًا",
  RAISE_dailySpendCapEgp: "رفع سقف الصرف اليومي (أول مرة أو لأكتر من الضعف)",
  RAISE_monthlySpendCapEgp: "رفع سقف الصرف الشهري (أول مرة أو لأكتر من الضعف)",
  RAISE_maxSpendPerJobEgp: "رفع أقصى صرف لكل عملية بحث (أول مرة أو لأكتر من الضعف)",
  COST_MODEL_CHANGE: "تغيير معادلة التكلفة — بتأثر على التقديرات والميزانيات بس، مش على فواتير المورد الفعلية",
  FX_CHANGE_GT_20PCT: "تغيير سعر الصرف بأكتر من 20%",
  POLICY_CHANGE: "تغيير المصدر الأساسي أو وضع التوجيه أو رفع السقف اليومي العام لأكتر من الضعف",
}

export const ELIGIBILITY_LABELS: Record<string, string> = {
  ADAPTER_NOT_INSTALLED: "الـ adapter مش متثبت في الكود",
  DISABLED: "المصدر متوقف",
  RIGHTS_UNREVIEWED: "حقوق الاستخدام لسه متراجعتش",
  RIGHTS_BLOCKED: "حقوق الاستخدام محظورة",
  CREDENTIALS_MISSING: "بيانات الدخول (env vars) ناقصة على السيرفر",
  CIRCUIT_OPEN: "الـ circuit breaker مفتوح بسبب أعطال متكررة",
  NO_DISPLAY_PERMISSION: "مفيش صلاحية DISPLAY",
  INTENT_UNSUPPORTED: "نوع البحث مش مدعوم",
  CATEGORY_UNSUPPORTED: "التصنيف مش مدعوم",
  REGION_UNSUPPORTED: "المنطقة مش مدعومة",
  COST_MODEL_NOT_SET: "معادلة التكلفة صفر — مصدر خارجي لازم يكون له تكلفة متسجلة",
  SPEND_CAPS_NOT_SET: "سقوف الصرف (يومي/شهري/لكل بحث) مش متحددة",
  FREE_QUOTA_NOT_DEFINED: "مصدر بحد مجاني من غير حد متعرّف — حدد PROVIDER_QUOTA_<KEY>_PER_DAY/PER_MONTH أو سجّل سعر",
}

/** `cls` is kept for backwards compatibility; new code should use `tone` with StatusPill. */
export const RIGHTS_STATUS: Record<string, { label: string; cls: string; tone: Tone }> = {
  UNREVIEWED: { label: "لم تتم المراجعة", cls: "bg-amber-500/10 text-amber-200 border-amber-500/30", tone: "warning" },
  APPROVED: { label: "معتمد", cls: "bg-emerald-500/10 text-emerald-200 border-emerald-500/30", tone: "success" },
  RESTRICTED: { label: "مقيد", cls: "bg-blue-500/10 text-blue-200 border-blue-500/30", tone: "info" },
  BLOCKED: { label: "محظور", cls: "bg-red-500/10 text-red-200 border-red-500/30", tone: "danger" },
}

export const HEALTH_LABELS: Record<string, { label: string; cls: string; tone: Tone }> = {
  UNKNOWN: { label: "غير معروف", cls: "bg-muted text-foreground border-border", tone: "neutral" },
  HEALTHY: { label: "سليم", cls: "bg-emerald-500/10 text-emerald-200 border-emerald-500/30", tone: "success" },
  DEGRADED: { label: "متدهور", cls: "bg-amber-500/10 text-amber-200 border-amber-500/30", tone: "warning" },
  DOWN: { label: "واقع", cls: "bg-red-500/10 text-red-200 border-red-500/30", tone: "danger" },
}

export const CIRCUIT_LABELS: Record<string, string> = { CLOSED: "مقفول (طبيعي)", OPEN: "مفتوح (موقوف مؤقتًا)", HALF_OPEN: "نص مفتوح (بيجرب)" }

export const WARNING_LABELS: Record<string, string> = {
  BELOW_TARGET_MARGIN: "الهامش أقل من المستهدف",
  COST_PER_RECORD_ABOVE_THRESHOLD: "تكلفة السجل أعلى من الحد المسموح",
  FX_STALE: "سعر الصرف قديم (أكتر من 30 يوم) للمصادر",
  SPEND_WITH_ZERO_QUALIFIED: "في صرف بدون أي نتيجة مؤهلة — خسارة متسجلة",
}

export const PERMITTED_USES = ["DISPLAY", "EXPORT", "REUSE", "CACHE"] as const
export const USE_LABELS: Record<string, string> = { DISPLAY: "عرض", EXPORT: "تصدير", REUSE: "إعادة استخدام", CACHE: "تخزين مؤقت" }

/* ------------------------------------------------------------------ */
/* UI bits                                                             */
/* ------------------------------------------------------------------ */

/** Map legacy color class strings to a kit tone so old call sites restyle automatically. */
function toneFromCls(cls?: string): Tone {
  if (!cls) return "neutral"
  if (/emerald|green/.test(cls)) return "success"
  if (/amber|yellow/.test(cls)) return "warning"
  if (/red|rose/.test(cls)) return "danger"
  if (/plum|magenta/.test(cls)) return "brand"
  if (/navy|blue/.test(cls)) return "info"
  return "neutral"
}

/** Status chip — thin wrapper over the kit StatusPill. Pass `tone` (preferred) or a legacy `cls`. */
export function Pill({ children, cls, tone, dot }: { children: ReactNode; cls?: string; tone?: Tone; dot?: boolean }) {
  return <StatusPill label={children} tone={tone ?? toneFromCls(cls)} dot={dot} />
}

export function EstimateTag({ children = "تقدير داخلي" }: { children?: ReactNode }) {
  return <StatusPill label={children} tone="brand" />
}

export function Note({ tone = "info", children }: { tone?: "info" | "warning" | "danger"; children: ReactNode }) {
  const Icon = tone === "info" ? Info : tone === "danger" ? ShieldAlert : AlertTriangle
  return (
    <Callout tone={tone} icon={<Icon className="mt-1 h-4 w-4 shrink-0" aria-hidden />}>
      {children}
    </Callout>
  )
}

export function Section({ title, description, actions, children, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Panel title={title} description={description} actions={actions} className={className}>
      {children}
    </Panel>
  )
}

export function Field({ id, label, hint, children }: { id: string; label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-[0.8125rem] font-medium text-foreground">
        {label}
      </Label>
      {children}
      {hint ? <p id={`${id}-hint`} className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

export function NativeSelect({ id, value, onChange, children, disabled, ariaLabel }: { id?: string; value: string; onChange: (v: string) => void; children: ReactNode; disabled?: boolean; ariaLabel?: string }) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm text-foreground transition-colors hover:border-[#3A4E80] focus-visible:border-focus/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </select>
  )
}

/** RTL-safe usage bar (spend vs cap) — kit ProgressBar with a traffic-light tone. */
export function UsageBar({ label, value, cap }: { label: string; value: number; cap: number }) {
  const ratio = cap > 0 ? Math.min(1, value / cap) : 0
  const tone = cap <= 0 ? "navy" : ratio >= 0.9 ? "danger" : ratio >= 0.7 ? "amber" : "emerald"
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          <span className="font-semibold text-foreground">{egp(value)}</span> / {cap > 0 ? egp(cap) : <span className="font-semibold text-rose-400">مفيش سقف</span>}
        </span>
      </div>
      <ProgressBar value={Math.round(ratio * 100)} max={100} label={label} tone={tone} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Reason / confirmation dialog                                       */
/* ------------------------------------------------------------------ */

type AskState = { title: string; description?: ReactNode; risks: string[]; danger?: boolean; confirmLabel?: string; resolve: (reason: string | null) => void }

/**
 * Hook implementing the 409 requiresConfirmation pattern:
 * send() → if API says requiresConfirmation, show the risks and require a
 * reason, then resend with { confirm: true, reason }.
 */
export function useRiskConfirm() {
  const [state, setState] = useState<AskState | null>(null)
  const [reason, setReason] = useState("")
  const resolved = useRef(false)

  const ask = useCallback((opts: Omit<AskState, "resolve">) => {
    resolved.current = false
    setReason("")
    return new Promise<string | null>((resolve) => setState({ ...opts, resolve }))
  }, [])

  const close = (value: string | null) => {
    if (state && !resolved.current) {
      resolved.current = true
      state.resolve(value)
    }
    setState(null)
  }

  /** Run a mutation with confirmation-on-409. Returns null if the admin cancelled. */
  const run = useCallback(
    async <T,>(send: (o: { confirm?: boolean; reason?: string }) => Promise<T>, fallbackRisk = "POLICY_CHANGE"): Promise<T | null> => {
      try {
        return await send({})
      } catch (e) {
        if (e instanceof ApiError && e.status === 409 && e.details?.requiresConfirmation) {
          const risks = Array.isArray(e.details.risks) && e.details.risks.length ? (e.details.risks as string[]) : [fallbackRisk]
          const r = await ask({ title: "تغيير عالي الخطورة — محتاج تأكيد", description: "التغيير ده هيتسجل في سجل التدقيق مع السبب. هيتطبق على عمليات البحث الجديدة بس.", risks, danger: true })
          if (!r) return null
          return await send({ confirm: true, reason: r })
        }
        throw e
      }
    },
    [ask],
  )

  const dialog = (
    <Dialog open={!!state} onOpenChange={(o) => (!o ? close(null) : undefined)}>
      <DialogContent dir="rtl" className="sm:max-w-lg">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle className={cn("text-base font-semibold", state?.danger ? "text-rose-300" : "text-foreground")}>{state?.title}</DialogTitle>
          {state?.description ? <DialogDescription className="text-[0.8125rem] leading-6">{state.description}</DialogDescription> : null}
        </DialogHeader>
        {state?.risks.length ? (
          <ul className="space-y-2 rounded-md border border-rose-500/30 bg-rose-500/10 p-3 text-[0.8125rem] text-rose-200" aria-label="المخاطر">
            {state.risks.map((r) => (
              <li key={r} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden />
                <span>
                  {RISK_LABELS[r] ?? r}{" "}
                  <span dir="ltr" className="font-mono text-[0.6875rem] text-rose-400">
                    ({r})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="risk-reason" className="text-[0.8125rem] font-medium text-foreground">
            سبب التغيير (إجباري)
          </Label>
          <Textarea id="risk-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder="مثلًا: راجعت شروط المورد بتاريخ ... / اختبار تكلفة ..." />
          <p className="text-xs text-muted-foreground">3 حروف على الأقل — هيتسجل في سجل التدقيق.</p>
        </div>
        <DialogFooter className="gap-2 sm:justify-start">
          <Button variant={state?.danger ? "destructive" : "default"} disabled={reason.trim().length < 3} onClick={() => close(reason.trim())}>
            {state?.confirmLabel ?? "أيوه، أكّد التغيير"}
          </Button>
          <Button variant="outline" onClick={() => close(null)}>
            إلغاء
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  return { run, ask, dialog }
}
