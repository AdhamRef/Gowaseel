"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { api } from "@/lib/client/api"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EstimateTag, Field, NativeSelect, Note, PERMITTED_USES, RIGHTS_STATUS, USE_LABELS, errMsg, parseNum, egp } from "./shared"
import type { CostModel, ProviderConsoleRow, SourceProviderRow } from "./types"

const COST_KEYS: { key: keyof CostModel; label: string }[] = [
  { key: "perRun", label: "لكل تشغيل (run)" },
  { key: "perQuery", label: "لكل استعلام (query)" },
  { key: "perRawRecord", label: "لكل سجل خام" },
  { key: "perDetailCall", label: "لكل طلب تفاصيل" },
  { key: "perEnrichmentCall", label: "لكل طلب إثراء" },
  { key: "fixedMinimum", label: "حد أدنى ثابت" },
]

const NUM_FIELDS = [
  "priority",
  "fxRateToEgp",
  "maxRecordsPerRequest",
  "concurrency",
  "rateLimitPerMinute",
  "timeoutMs",
  "retryCount",
  "dailySpendCapEgp",
  "monthlySpendCapEgp",
  "maxSpendPerJobEgp",
  "freshnessDays",
  "minQualityScore",
] as const
type NumField = (typeof NUM_FIELDS)[number]

const REQUIRED_FIELDS = ["phone", "website", "email", "address", "coordinates", "category"] as const
const REQUIRED_LABELS: Record<string, string> = { phone: "تليفون", website: "موقع", email: "إيميل", address: "عنوان", coordinates: "إحداثيات", category: "تصنيف" }

type Draft = Record<NumField, string> & {
  permittedUses: string[]
  rightsStatus: SourceProviderRow["rightsStatus"]
  rightsNotes: string
  supportedCategories: string[]
  supportedRegions: string[]
  currency: string
  costModel: Record<keyof CostModel, string>
  fallbackEligible: boolean
  requiredFields: string[]
}

function toDraft(p: SourceProviderRow): Draft {
  const cm = (p.costModel ?? {}) as CostModel
  const d = {
    permittedUses: [...p.permittedUses],
    rightsStatus: p.rightsStatus,
    rightsNotes: p.rightsNotes ?? "",
    supportedCategories: [...p.supportedCategories],
    supportedRegions: [...p.supportedRegions],
    currency: p.currency,
    costModel: Object.fromEntries(COST_KEYS.map(({ key }) => [key, cm[key] !== undefined ? String(cm[key]) : ""])) as Record<keyof CostModel, string>,
    fallbackEligible: p.fallbackEligible,
    requiredFields: [...p.requiredFields],
  } as Draft
  for (const k of NUM_FIELDS) d[k] = String(p[k])
  return d
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

export function ProviderEditDialog({
  row,
  open,
  onOpenChange,
  run,
  onSaved,
}: {
  row: ProviderConsoleRow
  open: boolean
  onOpenChange: (o: boolean) => void
  run: <T>(send: (o: { confirm?: boolean; reason?: string }) => Promise<T>) => Promise<T | null>
  onSaved: () => void
}) {
  const p = row.provider
  const [d, setD] = useState<Draft>(() => toDraft(p))
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (open) setD(toDraft(p))
    // Reset only when (re)opened or the server-side version changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, p.configVersion])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const toggleIn = (k: "permittedUses" | "supportedCategories" | "supportedRegions" | "requiredFields", v: string, on: boolean) =>
    setD((x) => ({ ...x, [k]: on ? [...new Set([...x[k], v])] : x[k].filter((y) => y !== v) }))

  const restricted = !!row.adapter?.displayRestricted
  const external = !p.isDemo && p.adapterKey !== "local_cache"

  // Live preview of the per-page estimate (same formula as server).
  const cmNum: CostModel = Object.fromEntries(COST_KEYS.map(({ key }) => [key, parseNum(d.costModel[key]) ?? 0])) as CostModel
  const pageLimit = parseNum(d.maxRecordsPerRequest) ?? p.maxRecordsPerRequest
  const vendorPage = Math.max((cmNum.perRun ?? 0) + (cmNum.perQuery ?? 0) + (cmNum.perRawRecord ?? 0) * pageLimit, cmNum.fixedMinimum ?? 0)
  const pageEgp = vendorPage * (parseNum(d.fxRateToEgp) ?? p.fxRateToEgp)

  const buildPatch = () => {
    const patch: Record<string, unknown> = {}
    for (const k of NUM_FIELDS) {
      const n = parseNum(d[k])
      if (n === undefined) throw new Error(`القيمة "${k}" مش رقم صحيح`)
      if (n !== p[k]) patch[k] = n
    }
    if (!sameSet(d.permittedUses, p.permittedUses)) patch.permittedUses = d.permittedUses
    if (d.rightsStatus !== p.rightsStatus) patch.rightsStatus = d.rightsStatus
    if (d.rightsNotes !== (p.rightsNotes ?? "")) patch.rightsNotes = d.rightsNotes
    if (!sameSet(d.supportedCategories, p.supportedCategories)) patch.supportedCategories = d.supportedCategories
    if (!sameSet(d.supportedRegions, p.supportedRegions)) patch.supportedRegions = d.supportedRegions
    const cur = d.currency.trim().toUpperCase()
    if (cur.length !== 3) throw new Error("العملة لازم تكون 3 حروف (USD, EGP, EUR…)")
    if (cur !== p.currency) patch.currency = cur
    const cm: CostModel = {}
    for (const { key } of COST_KEYS) {
      const raw = d.costModel[key]
      if (raw.trim() === "") continue
      const n = parseNum(raw)
      if (n === undefined || n < 0) throw new Error("معادلة التكلفة فيها رقم مش صحيح")
      cm[key] = n
    }
    const curCm = (p.costModel ?? {}) as CostModel
    const cmChanged = COST_KEYS.some(({ key }) => (cm[key] ?? undefined) !== (curCm[key] ?? undefined))
    if (cmChanged) patch.costModel = cm
    if (d.fallbackEligible !== p.fallbackEligible) patch.fallbackEligible = d.fallbackEligible
    if (!sameSet(d.requiredFields, p.requiredFields)) patch.requiredFields = d.requiredFields
    return patch
  }

  const save = async () => {
    let patch: Record<string, unknown>
    try {
      patch = buildPatch()
    } catch (e) {
      toast.error(errMsg(e))
      return
    }
    if (!Object.keys(patch).length) {
      toast.info("مفيش تغييرات")
      return
    }
    setSaving(true)
    try {
      const res = await run((o) => api<{ provider: SourceProviderRow }>(`/api/admin/providers/${encodeURIComponent(p.key)}`, { method: "PATCH", body: { patch, ...o } }))
      if (res) {
        toast.success(`اتحفظت إعدادات ${p.name} (نسخة ${res.provider.configVersion}) — للبحث الجديد بس`)
        onOpenChange(false)
        onSaved()
      }
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setSaving(false)
    }
  }

  const numInput = (k: NumField, label: string, opts: { hint?: string; step?: string; min?: number; max?: number } = {}) => (
    <Field id={`pe-${p.key}-${k}`} label={label} hint={opts.hint}>
      <Input id={`pe-${p.key}-${k}`} type="number" step={opts.step ?? "1"} min={opts.min} max={opts.max} value={d[k]} onChange={(e) => set(k, e.target.value)} />
    </Field>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle>
            تعديل {p.name} <span dir="ltr" className="font-mono text-xs font-normal text-muted-foreground">({p.key})</span>
          </DialogTitle>
          <DialogDescription>التغييرات بتطبق على عمليات البحث الجديدة بس. العمليات الشغالة بتكمل بنسخة الإعدادات اللي بدأت بيها (نسخة {p.configVersion}).</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Rights */}
          <fieldset className="space-y-3 rounded-lg border border-border p-4">
            <legend className="px-1 text-[0.8125rem] font-semibold text-foreground">الحقوق والاستخدامات المسموحة</legend>
            {row.adapter?.rightsSummary ? <Note>ملخص كاتب الـ adapter (لازم تراجع الشروط بنفسك): {row.adapter.rightsSummary}</Note> : null}
            <Field id={`pe-${p.key}-rights`} label="حالة مراجعة الحقوق">
              <NativeSelect id={`pe-${p.key}-rights`} value={d.rightsStatus} onChange={(v) => set("rightsStatus", v as Draft["rightsStatus"])}>
                {Object.entries(RIGHTS_STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label} ({k})
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <div>
              <p className="mb-2 text-[0.8125rem] font-medium text-foreground">الاستخدامات المسموحة</p>
              <div className="flex flex-wrap gap-4">
                {PERMITTED_USES.map((u) => {
                  const blocked = restricted && (u === "EXPORT" || u === "REUSE")
                  return (
                    <label key={u} className="flex items-center gap-2 text-[0.8125rem]">
                      <Checkbox checked={d.permittedUses.includes(u)} disabled={blocked && !d.permittedUses.includes(u)} onCheckedChange={(c) => toggleIn("permittedUses", u, c === true)} />
                      {USE_LABELS[u]} <span dir="ltr" className="font-mono text-[0.6875rem] text-muted-foreground">{u}</span>
                    </label>
                  )
                })}
              </div>
              {restricted ? <p className="mt-2 text-xs text-amber-800">شروط المصدر ده فيها قيود عرض (displayRestricted) — السيرفر مش هيسمح بـ EXPORT أو REUSE.</p> : null}
              {!d.permittedUses.includes("DISPLAY") ? <p className="mt-2 text-xs text-rose-700">من غير DISPLAY المصدر هيبقى غير مؤهل.</p> : null}
            </div>
            <Field id={`pe-${p.key}-notes`} label="ملاحظات المراجعة" hint="مثلًا: رابط الشروط، تاريخ المراجعة، القيود على التخزين والتصدير.">
              <Textarea id={`pe-${p.key}-notes`} rows={3} maxLength={4000} value={d.rightsNotes} onChange={(e) => set("rightsNotes", e.target.value)} />
            </Field>
          </fieldset>

          {/* Cost model */}
          <fieldset className="space-y-3 rounded-lg border border-border p-4">
            <legend className="flex items-center gap-2 px-1 text-[0.8125rem] font-semibold text-foreground">
              معادلة التكلفة وسعر الصرف <EstimateTag />
            </legend>
            <p className="text-xs leading-5 text-muted-foreground">الأرقام دي تقديرية بعملة المورد وبتستخدم في الميزانيات والتقديرات بس — مش بتغيّر فاتورة المورد الفعلية. سجّل الفواتير الحقيقية من صفحة التكاليف.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {COST_KEYS.map(({ key, label }) => (
                <Field key={key} id={`pe-${p.key}-cm-${key}`} label={`${label} (${d.currency || "—"})`}>
                  <Input id={`pe-${p.key}-cm-${key}`} type="number" min={0} step="any" value={d.costModel[key]} onChange={(e) => set("costModel", { ...d.costModel, [key]: e.target.value })} />
                </Field>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field id={`pe-${p.key}-cur`} label="العملة (ISO)">
                <Input id={`pe-${p.key}-cur`} maxLength={3} value={d.currency} onChange={(e) => set("currency", e.target.value.toUpperCase())} />
              </Field>
              {numInput("fxRateToEgp", "سعر الصرف لـ ج.م", { step: "any", min: 0, hint: "تغيير أكتر من 20٪ محتاج تأكيد" })}
            </div>
            <p className="rounded-md bg-[#F8FAFC] px-3 py-2 text-[0.8125rem] text-foreground">
              تقدير صفحة واحدة ({pageLimit} سجل خام): <strong>{egp(pageEgp)}</strong> <EstimateTag />
            </p>
            {external && pageEgp <= 0 ? <Note tone="warning">مصدر خارجي بمعادلة تكلفة صفر هيبقى غير مؤهل (COST_MODEL_NOT_SET).</Note> : null}
          </fieldset>

          {/* Limits & budgets */}
          <fieldset className="space-y-3 rounded-lg border border-border p-4">
            <legend className="px-1 text-[0.8125rem] font-semibold text-foreground">الحدود والميزانيات</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {numInput("dailySpendCapEgp", "سقف الصرف اليومي (ج.م)", { min: 0, step: "any" })}
              {numInput("monthlySpendCapEgp", "سقف الصرف الشهري (ج.م)", { min: 0, step: "any" })}
              {numInput("maxSpendPerJobEgp", "أقصى صرف لكل بحث (ج.م)", { min: 0, step: "any" })}
            </div>
            {(external || pageEgp > 0) && [d.dailySpendCapEgp, d.monthlySpendCapEgp, d.maxSpendPerJobEgp].some((v) => !(Number(v) > 0)) ? (
              <Note tone="warning">لازم الـ 3 سقوف يكونوا أكبر من صفر، وإلا المصدر هيبقى غير مؤهل (SPEND_CAPS_NOT_SET).</Note>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-3">
              {numInput("priority", "الأولوية (الأقل أولًا)", { min: 0, max: 10000 })}
              {numInput("maxRecordsPerRequest", "أقصى سجلات لكل طلب", { min: 1, max: 500 })}
              {numInput("concurrency", "التوازي", { min: 1, max: 20 })}
              {numInput("rateLimitPerMinute", "حد الطلبات في الدقيقة", { min: 0, max: 10000 })}
              {numInput("timeoutMs", "المهلة (ms)", { min: 1000, max: 300000 })}
              {numInput("retryCount", "عدد المحاولات", { min: 0, max: 5 })}
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor={`pe-${p.key}-fb`}>ممكن يُستخدم كبديل (fallback)</Label>
              <Switch id={`pe-${p.key}-fb`} checked={d.fallbackEligible} onCheckedChange={(v) => set("fallbackEligible", v)} />
            </div>
          </fieldset>

          {/* Quality */}
          <fieldset className="space-y-3 rounded-lg border border-border p-4">
            <legend className="px-1 text-[0.8125rem] font-semibold text-foreground">الجودة والحداثة والتغطية</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {numInput("freshnessDays", "مدة الحداثة (يوم)", { min: 1, max: 365 })}
              {numInput("minQualityScore", "أقل درجة جودة (0-100)", { min: 0, max: 100 })}
            </div>
            <div>
              <p className="mb-2 text-[0.8125rem] font-medium text-foreground">حقول مطلوبة عشان السجل يتحسب مؤهل</p>
              <div className="flex flex-wrap gap-4">
                {REQUIRED_FIELDS.map((f) => (
                  <label key={f} className="flex items-center gap-2 text-[0.8125rem]">
                    <Checkbox checked={d.requiredFields.includes(f)} onCheckedChange={(c) => toggleIn("requiredFields", f, c === true)} />
                    {REQUIRED_LABELS[f]}
                  </label>
                ))}
              </div>
            </div>
            <KeyChecklist
              title="التصنيفات المدعومة"
              allKey="*"
              allLabel="كل التصنيفات (*)"
              items={CATEGORIES.map((c) => ({ key: c.key, label: c.ar }))}
              selected={d.supportedCategories}
              onToggle={(k, on) => toggleIn("supportedCategories", k, on)}
            />
            <KeyChecklist
              title="المناطق المدعومة"
              allKey="EG"
              allLabel="كل مصر (EG)"
              items={GOVERNORATES.map((g) => ({ key: g.key, label: g.ar }))}
              selected={d.supportedRegions}
              onToggle={(k, on) => toggleIn("supportedRegions", k, on)}
            />
          </fieldset>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            إلغاء
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "بيتحفظ…" : "احفظ (للبحث الجديد)"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function KeyChecklist({ title, allKey, allLabel, items, selected, onToggle }: { title: string; allKey: string; allLabel: string; items: { key: string; label: string }[]; selected: string[]; onToggle: (k: string, on: boolean) => void }) {
  const all = selected.includes(allKey) || selected.length === 0
  return (
    <details className="rounded-md border border-border p-3" open={!all}>
      <summary className="cursor-pointer text-[0.8125rem] font-medium text-foreground">
        {title}: {selected.length === 0 ? "مفيش قيود (الكل)" : selected.includes(allKey) ? allLabel : `${selected.length} مختارة`}
      </summary>
      <label className="mt-3 flex items-center gap-2 text-[0.8125rem] font-medium">
        <Checkbox checked={selected.includes(allKey)} onCheckedChange={(c) => onToggle(allKey, c === true)} />
        {allLabel}
      </label>
      <div className="mt-2 grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
        {items.map((it) => (
          <label key={it.key} className="flex items-center gap-2 text-[0.8125rem]">
            <Checkbox checked={selected.includes(it.key)} onCheckedChange={(c) => onToggle(it.key, c === true)} />
            {it.label}
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">القائمة الفاضية = مفيش قيود.</p>
    </details>
  )
}
