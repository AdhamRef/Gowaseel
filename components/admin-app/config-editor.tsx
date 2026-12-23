"use client"

import { useEffect, useRef, useState, type RefObject, type ReactNode } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { api, fetcher } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { ErrorState, LoadingRows, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage, Field, JsonDetails, parseIntStrict, toLatinDigits, useBusy } from "./shared"

export interface ConfigVersion {
  id: string
  version: number
  value: unknown
  changedById: string | null
  reason: string | null
  createdAt: string
}

export interface ConfigResponse<T> {
  key: string
  value: T
  versions: ConfigVersion[]
}

/** Integer field descriptor; ranges mirror server/config/defaults.ts. */
export interface IntFieldDef<K extends string> {
  key: K
  label: string
  min: number
  max: number
  hint?: string
}

export function validateInt(raw: string, def: { min: number; max: number }): { value?: number; error?: string } {
  const n = parseIntStrict(raw)
  if (n === null) return { error: "اكتب رقم صحيح من غير كسور." }
  if (n < def.min || n > def.max) return { error: `لازم يكون بين ${def.min} و ${def.max}.` }
  return { value: n }
}

export function validateDecimal(raw: string, def: { min: number; max: number }): { value?: number; error?: string } {
  const s = toLatinDigits(raw).trim().replace("٫", ".")
  if (!/^\d+(\.\d+)?$/.test(s)) return { error: "اكتب رقم صحيح." }
  const n = Number(s)
  if (n < def.min || n > def.max) return { error: `لازم يكون بين ${def.min} و ${def.max}.` }
  return { value: n }
}

/**
 * Loads a versioned admin config, hands its value to a form renderer, and
 * saves with a mandatory change reason. Shows the version history.
 */
export function ConfigEditor<T extends Record<string, unknown>>({
  configKey,
  title,
  description,
  children,
}: {
  configKey: "search" | "payments.vodafoneCash" | "ai" | "audience" | "payments.paymob" | "support"
  title: string
  description?: ReactNode
  /** Renders the form fields. The form must set `builder.current` to a function returning the full value, or null when invalid. */
  children: (args: { value: T; builder: RefObject<(() => T | null) | null> }) => ReactNode
}) {
  const url = `/api/admin/settings?key=${encodeURIComponent(configKey)}`
  const { data, error, isLoading, mutate } = useSWR<ConfigResponse<T>>(url, fetcher)
  const builder = useRef<(() => T | null) | null>(null)
  const [reason, setReason] = useState("")
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [formKey, setFormKey] = useState(0)
  const { busy, run } = useBusy()

  useEffect(() => {
    // Reset the form when fresh data arrives after save.
    setFormKey((k) => k + 1)
  }, [data?.versions?.[0]?.version])

  if (error) return <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
  if (isLoading || !data) return <LoadingRows rows={6} />

  async function save() {
    const value = builder.current?.()
    if (!value) {
      toast.error("فيه حقول محتاجة تتصلّح قبل الحفظ.")
      return
    }
    if (reason.trim().length < 3) {
      setReasonError("سبب التغيير مطلوب (3 حروف على الأقل).")
      return
    }
    setReasonError(null)
    await run(async () => {
      try {
        await api("/api/admin/settings", { method: "PUT", body: { key: configKey, value, reason: reason.trim() } })
        toast.success("الإعدادات اتحفظت")
        setReason("")
        await mutate()
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })
  }

  const current = data.versions[0]

  return (
    <div className="space-y-5">
      <Panel
        title={title}
        description={description}
        actions={<StatusPill label={current ? `نسخة ${current.version}` : "الإعدادات الافتراضية"} tone={current ? "info" : "neutral"} />}
        padded={false}
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <div key={formKey} className="divide-y divide-border">
            {children({ value: data.value, builder })}
          </div>
          <div className="grid gap-4 border-t border-border bg-canvas px-5 py-5 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8">
            <div>
              <h3 className="text-sm font-semibold text-foreground">حفظ نسخة جديدة</h3>
              <p className="mt-1 text-meta text-muted-foreground">كل حفظ بيعمل نسخة جديدة مع سببه.</p>
            </div>
            <div className="max-w-xl space-y-3">
              <Field label="سبب التغيير" required error={reasonError} hint="بيتسجّل في سجل الإصدارات وسجل التغييرات.">
                {({ id, describedBy, invalid }) => (
                  <Textarea id={id} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="bg-card" />
                )}
              </Field>
              <Button type="submit" loading={busy}>
                احفظ الإعدادات
              </Button>
            </div>
          </div>
        </form>
      </Panel>

      <Panel title="سجل الإصدارات" description="آخر 20 نسخة محفوظة. القيم القديمة محفوظة ومش بتتمسح." padded={data.versions.length === 0} bodyClassName="overflow-hidden rounded-b-xl">
        {data.versions.length === 0 ? (
          <p className="text-sm text-muted-foreground">لسه مفيش تعديلات. الإعدادات الافتراضية هي اللي شغالة.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.versions.map((v) => (
              <li key={v.id} className="flex flex-col gap-1 px-5 py-3 text-sm sm:px-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <span className="font-medium text-foreground">نسخة <bdi className="num">{v.version}</bdi></span>
                  <bdi className="ms-3 text-meta text-muted-foreground">{formatDate(v.createdAt)}</bdi>
                  <p className="text-muted-foreground">{v.reason ?? "—"}</p>
                </div>
                <JsonDetails value={v.value} summary="القيم" />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

/** Settings section: label column (title + help) beside a form column. */
export function FormSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 px-5 py-6 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description ? <p className="mt-1 text-meta text-muted-foreground">{description}</p> : null}
      </div>
      <div className="min-w-0 max-w-2xl space-y-4">{children}</div>
    </section>
  )
}

/** Integer input bound to a string state. */
export function IntInput({ def, value, error, onChange, suffix }: { def: { label: string; hint?: string; min: number; max: number }; value: string; error?: string; onChange: (v: string) => void; suffix?: string }) {
  return (
    <Field label={def.label} required error={error} hint={def.hint ?? `من ${def.min} لـ ${def.max}${suffix ? ` ${suffix}` : ""}`}>
      {({ id, describedBy, invalid }) => (
        <Input id={id} dir="ltr" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num" />
      )}
    </Field>
  )
}
