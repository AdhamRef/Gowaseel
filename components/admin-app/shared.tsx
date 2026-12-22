"use client"

import { useId, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { ApiError } from "@/lib/client/api"
import { Button, buttonVariants } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { DetailList, Panel, StatusPill } from "@/components/kit"
import { cn } from "@/lib/utils"

/** Heuristic payment flags — they only FLAG for investigation, never decide. */
export const PAYMENT_FLAG_LABELS: Record<string, string> = {
  DUPLICATE_SCREENSHOT: "صورة مستخدمة قبل كده",
  DUPLICATE_CUSTOMER_REFERENCE: "رقم عملية مكرر",
  REFERENCE_ALREADY_VERIFIED: "رقم عملية متسجل على طلب تاني",
  RESUBMISSION: "إعادة رفع",
}

export function FlagBadges({ flags }: { flags?: string[] | null }) {
  if (!flags?.length) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <StatusPill key={f} label={PAYMENT_FLAG_LABELS[f] ?? f} tone={f === "RESUBMISSION" ? "warning" : "danger"} dot />
      ))}
    </div>
  )
}

export const KIND_LABELS: Record<string, string> = { CREDITS: "رصيد عملاء", COURSE: "الكورس" }

/** Human-readable message for any thrown value (API errors carry safe Arabic text). */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 403) return e.message || "الصفحة دي للأدمن فقط — صلاحيتك مش كفاية."
    return e.message
  }
  if (e instanceof Error) return e.message
  return "حصل خطأ غير متوقع. جرّب تاني."
}

/** Labeled form field wrapper with error + hint wired to aria attributes. */
export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string
  hint?: ReactNode
  error?: string | null
  required?: boolean
  className?: string
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode
}) {
  const id = useId()
  const hintId = `${id}-hint`
  const errId = `${id}-err`
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required ? <span className="text-destructive-ink" aria-hidden> *</span> : null}
      </Label>
      {children({ id, describedBy, invalid: !!error })}
      {hint ? <p id={hintId} className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p id={errId} role="alert" className="text-xs font-medium text-destructive-ink">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** Simple previous/next pager. */
export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <nav aria-label="التنقل بين الصفحات" className="-mx-5 -mb-5 mt-4 flex items-center justify-between gap-2 border-t border-border px-5 py-3 text-sm sm:-mx-6 sm:-mb-6 sm:px-6">
      <span className="text-muted-foreground num">
        <span className="font-medium text-foreground">
          {from}–{to}
        </span>{" "}
        من {total}
      </span>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronRight aria-hidden /> السابق
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          التالي <ChevronLeft aria-hidden />
        </Button>
      </div>
    </nav>
  )
}

/** Controlled confirm dialog for destructive / irreversible actions. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  approve,
  busy,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  destructive?: boolean
  /** Payment approval only: the green confirm button. */
  approve?: boolean
  busy?: boolean
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className={cn("text-base font-semibold", destructive ? "text-destructive-ink" : "text-foreground")}>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="text-sm leading-6 text-muted-foreground">{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction
            disabled={busy}
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
            className={cn(buttonVariants({ variant: destructive ? "destructive" : approve ? "success" : "default" }))}
          >
            {busy ? "جاري التنفيذ..." : confirmLabel}
          </AlertDialogAction>
          <AlertDialogCancel disabled={busy} className={cn(buttonVariants({ variant: "outline" }))}>
            رجوع
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Compact JSON viewer inside a disclosure. */
export function JsonDetails({ value, summary = "التفاصيل" }: { value: unknown; summary?: string }) {
  if (value === null || value === undefined) return <span className="text-xs text-muted-foreground">—</span>
  let text: string
  try {
    text = JSON.stringify(value, null, 2)
  } catch {
    text = String(value)
  }
  return (
    <details className="group max-w-md">
      <summary className="inline-flex cursor-pointer max-sm:min-h-11 list-none items-center gap-1 rounded-sm text-xs font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <ChevronLeft aria-hidden className="h-3.5 w-3.5 transition-transform group-open:-rotate-90 motion-reduce:transition-none" />
        {summary}
      </summary>
      <pre dir="ltr" className="mt-2 max-h-64 overflow-auto rounded-md border border-border bg-canvas p-2.5 text-start num text-xs leading-snug text-foreground">
        {text}
      </pre>
    </details>
  )
}

/** Card section used across admin pages (now the kit Panel). */
export function Section({ title, description, actions, children, className }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Panel title={title} description={description} actions={actions} className={className}>
      {children}
    </Panel>
  )
}

/** Key/value row list (now the kit DetailList). */
export function KV({ items }: { items: Array<[string, ReactNode]> }) {
  return <DetailList items={items.map(([k, v]) => [k, v ?? "—"] as [ReactNode, ReactNode])} />
}

/** Compact single-column key/value list for a detail page's right rail. */
export function RailDetails({ items }: { items: Array<[ReactNode, ReactNode]> }) {
  return (
    <dl className="-my-1.5 divide-y divide-border text-sm">
      {items.map(([k, v], i) => (
        <div key={i} className="grid grid-cols-[minmax(0,110px)_minmax(0,1fr)] items-baseline gap-3 py-2">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words font-medium text-foreground">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Parse an EGP amount typed by staff into minor units (piastres). Returns null if invalid. */
export function parseEgpToMinor(input: string): number | null {
  const normalized = toLatinDigits(input).replace(/[,\s]/g, "").replace("٫", ".")
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  const n = Number(normalized)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100)
}

/** Parse an integer (optionally signed) typed with Arabic or Latin digits. */
export function parseIntStrict(input: string, { signed = false } = {}): number | null {
  const s = toLatinDigits(input).trim()
  const re = signed ? /^[-+]?\d+$/ : /^\d+$/
  if (!re.test(s)) return null
  const n = Number(s)
  return Number.isSafeInteger(n) ? n : null
}

export function toLatinDigits(s: string) {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
}

/** Avatar-style initials for a person. */
export function initialsOf(name: string | null | undefined, email?: string | null) {
  const src = (name || email || "؟").trim()
  const parts = src.split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)).toUpperCase()
}

/** Hook-ish helper: tracks a single in-flight async action to prevent double submits. */
export function useBusy() {
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    // Ref guard blocks double clicks that land before React re-renders.
    if (inFlight.current) return undefined
    inFlight.current = true
    setBusy(true)
    try {
      return await fn()
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  return { busy, run }
}
