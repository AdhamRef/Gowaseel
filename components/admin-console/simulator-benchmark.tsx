"use client"

import { useState } from "react"
import { toast } from "sonner"
import { FlaskConical, Gauge } from "lucide-react"
import { api } from "@/lib/client/api"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTable } from "@/components/kit"
import { cn } from "@/lib/utils"
import { ELIGIBILITY_LABELS, EstimateTag, Field, NativeSelect, Note, Pill, RIGHTS_STATUS, Section, egp, errMsg, pct, num, useRiskConfirm } from "./shared"
import type { ProviderConsoleRow } from "./types"

function GeoCategoryFields({ idPrefix, categoryKey, governorateKey, cityKey, onChange }: { idPrefix: string; categoryKey: string; governorateKey: string; cityKey: string; onChange: (p: { categoryKey?: string; governorateKey?: string; cityKey?: string }) => void }) {
  const gov = GOVERNORATES.find((g) => g.key === governorateKey)
  return (
    <>
      <Field id={`${idPrefix}-cat`} label="التصنيف">
        <NativeSelect id={`${idPrefix}-cat`} value={categoryKey} onChange={(v) => onChange({ categoryKey: v })}>
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.ar}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id={`${idPrefix}-gov`} label="المحافظة">
        <NativeSelect id={`${idPrefix}-gov`} value={governorateKey} onChange={(v) => onChange({ governorateKey: v, cityKey: "" })}>
          {GOVERNORATES.map((g) => (
            <option key={g.key} value={g.key}>
              {g.ar}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id={`${idPrefix}-city`} label="المدينة (اختياري)">
        <NativeSelect id={`${idPrefix}-city`} value={cityKey} onChange={(v) => onChange({ cityKey: v })} disabled={!gov?.cities.length}>
          <option value="">كل المحافظة</option>
          {gov?.cities.map((c) => (
            <option key={c.key} value={c.key}>
              {c.ar}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </>
  )
}

interface SimRow {
  key: string
  name: string
  isDemo: boolean
  eligibility: { eligible: boolean; reasons: string[] }
  rightsStatus: string
  exportable: boolean
  assumptions: { yieldSource: string; qualifiedYield: number; pages: number; rawPerPage: number }
  estimatedCostEgp: number
  estimatedCostPerQualifiedEgp: number | null
  expectedCostPerQualifiedEgp: number
  projectedGrossMarginPct: number | null
}
interface SimResult {
  label: string
  records: number
  avgPricePerCreditEgp: number | null
  providers: SimRow[]
}

const PRESET_CATS = ["restaurants", "software-companies", "real-estate", "factories"]
const PRESET_GOVS = ["cairo", "giza", "alexandria"]

export function ProviderSimulator() {
  const [q, setQ] = useState({ categoryKey: "restaurants", governorateKey: "cairo", cityKey: "", records: "100" })
  const [res, setRes] = useState<SimResult | null>(null)
  const [loading, setLoading] = useState(false)

  const simulate = async (over?: Partial<typeof q>) => {
    const next = { ...q, ...over }
    setQ(next)
    const records = Number(next.records)
    if (!Number.isInteger(records) || records < 1 || records > 5000) {
      toast.error("عدد السجلات لازم يكون بين 1 و 5000")
      return
    }
    setLoading(true)
    try {
      setRes(await api<SimResult>("/api/admin/providers/simulate", { method: "POST", body: { categoryKey: next.categoryKey, governorateKey: next.governorateKey, cityKey: next.cityKey || null, records } }))
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setLoading(false)
    }
  }

  const sorted = res ? [...res.providers].sort((a, b) => Number(b.eligibility.eligible) - Number(a.eligibility.eligible) || a.expectedCostPerQualifiedEgp - b.expectedCostPerQualifiedEgp) : []

  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-muted-foreground" aria-hidden /> محاكي مقارنة المصادر <EstimateTag>للقراءة بس — تقدير</EstimateTag>
        </span>
      }
      description="مش بيكلم أي مورد ومش بيصرف فلوس. الأرقام تقديرات من معادلات التكلفة المتسجلة ونسبة التأهيل الملاحظة — مش عروض أسعار من الموردين."
    >
      <div className="mb-4">
        <p className="mb-2 text-xs font-medium text-muted-foreground">أمثلة جاهزة (ضغطة واحدة):</p>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_CATS.flatMap((c) =>
            PRESET_GOVS.map((g) => (
              <Button key={`${c}-${g}`} size="sm" variant="outline" disabled={loading} onClick={() => simulate({ categoryKey: c, governorateKey: g, cityKey: "" })}>
                {CATEGORIES.find((x) => x.key === c)?.ar} · {GOVERNORATES.find((x) => x.key === g)?.ar}
              </Button>
            )),
          )}
        </div>
      </div>
      <form
        className="grid gap-3 border-t border-border pt-4 sm:grid-cols-5 sm:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          simulate()
        }}
      >
        <GeoCategoryFields idPrefix="sim" categoryKey={q.categoryKey} governorateKey={q.governorateKey} cityKey={q.cityKey} onChange={(p) => setQ((x) => ({ ...x, ...p }))} />
        <Field id="sim-records" label="عدد السجلات المؤهلة المطلوبة">
          <Input id="sim-records" type="number" min={1} max={5000} value={q.records} onChange={(e) => setQ((x) => ({ ...x, records: e.target.value }))} />
        </Field>
        <Button type="submit" disabled={loading}>
          {loading ? "بيحسب…" : "احسب التقدير"}
        </Button>
      </form>

      {res ? (
        <div className="mt-5 space-y-3">
          <Note tone="warning">
            <strong>تقدير:</strong> {res.label}. متوسط سعر الكريدت المستخدم في الهامش: {res.avgPricePerCreditEgp !== null ? egp(res.avgPricePerCreditEgp) : "N/A (مفيش باقات مفعلة)"}.
          </Note>
          <div className="-mx-4 -mb-4 border-t border-border">
            <DataTable
              className="mx-0 mt-0 [&_table]:min-w-[53.75rem]"
              caption="نتيجة المحاكاة"
              head={["المصدر", "الأهلية", "الحقوق / التصدير", "الافتراضات", <span key="c" className="block text-end">التكلفة التقديرية</span>, <span key="q" className="block text-end">لكل سجل مؤهل</span>, <span key="m" className="block text-end">الهامش المتوقع</span>]}
            >
              {sorted.map((r) => (
                <tr key={r.key}>
                  <td>
                    <p className="flex items-center gap-1.5 font-medium text-foreground">
                      {r.name} {r.isDemo ? <Pill tone="warning">تجريبي</Pill> : null}
                    </p>
                    <p dir="ltr" className="text-right font-mono text-xs text-muted-foreground">
                      {r.key}
                    </p>
                  </td>
                  <td className="max-w-56 whitespace-normal text-xs">
                    {r.eligibility.eligible ? <Pill tone="success">مؤهل</Pill> : <span className="text-rose-300">{r.eligibility.reasons.map((x) => ELIGIBILITY_LABELS[x] ?? x).join("، ")}</span>}
                  </td>
                  <td className="text-xs text-muted-foreground">
                    {RIGHTS_STATUS[r.rightsStatus]?.label ?? r.rightsStatus} · {r.exportable ? "تصدير مسموح" : "تصدير ممنوع"}
                  </td>
                  <td className="whitespace-normal text-xs text-muted-foreground">
                    نسبة تأهيل {pct(r.assumptions.qualifiedYield * 100, 0)} ({r.assumptions.yieldSource === "OBSERVED_30D" ? "ملاحظة 30 يوم" : "افتراض 50%"}) · {num(r.assumptions.pages, 0)} صفحة × {num(r.assumptions.rawPerPage, 0)}
                  </td>
                  <td className="text-end tabular-nums">{egp(r.estimatedCostEgp)}</td>
                  <td className="text-end tabular-nums">
                    {egp(r.estimatedCostPerQualifiedEgp)}
                    <p className="text-xs text-muted-foreground">متوقع: {egp(r.expectedCostPerQualifiedEgp)}</p>
                  </td>
                  <td className={cn("text-end tabular-nums", r.projectedGrossMarginPct !== null && r.projectedGrossMarginPct < 0 && "font-semibold text-rose-300")}>{pct(r.projectedGrossMarginPct)}</td>
                </tr>
              ))}
            </DataTable>
          </div>
        </div>
      ) : null}
    </Section>
  )
}

interface BenchResult {
  eventId: string
  raw: number
  unique: number
  qualified: number
  duplicates: number
  completeness: { phone: number; website: number; address: number }
  latencyMs: number
  costEgp: number
  costPerQualifiedEgp: number | null
}

export function ProviderBenchmark({ providers, onDone }: { providers: ProviderConsoleRow[]; onDone: () => void }) {
  const candidates = providers.filter((r) => r.installed && r.provider.adapterKey !== "local_cache")
  const [f, setF] = useState({ providerKey: candidates[0]?.provider.key ?? "", categoryKey: "restaurants", governorateKey: "cairo", cityKey: "", maxRecords: "10", maxBudgetEgp: "20" })
  const [ack, setAck] = useState(false)
  const [running, setRunning] = useState(false)
  const [res, setRes] = useState<BenchResult | null>(null)
  const { ask, dialog } = useRiskConfirm()

  const start = async () => {
    const maxRecords = Number(f.maxRecords)
    const maxBudgetEgp = Number(f.maxBudgetEgp)
    if (!f.providerKey) return toast.error("اختار مصدر")
    if (!Number.isInteger(maxRecords) || maxRecords < 1 || maxRecords > 20) return toast.error("عدد السجلات من 1 لـ 20")
    if (!(maxBudgetEgp > 0) || maxBudgetEgp > 500) return toast.error("الميزانية لازم تكون أكبر من صفر ولحد 500 ج.م")
    const prov = candidates.find((r) => r.provider.key === f.providerKey)
    const ok = await ask({
      title: "تأكيد اختبار حي (بيصرف فلوس حقيقية)",
      description: `هيتعمل طلب حقيقي واحد لـ ${prov?.provider.name ?? f.providerKey} بحد أقصى ${maxRecords} سجل وميزانية ${egp(maxBudgetEgp)}. لو التكلفة المتوقعة أعلى من الميزانية الطلب هيترفض قبل ما يتبعت. اكتب سبب الاختبار للسجل.`,
      risks: [],
      danger: true,
      confirmLabel: `أيوه، شغّل الاختبار بحد ${egp(maxBudgetEgp)}`,
    })
    if (!ok) return
    setRunning(true)
    setRes(null)
    try {
      const r = await api<BenchResult>("/api/admin/providers/benchmark", {
        method: "POST",
        body: { providerKey: f.providerKey, categoryKey: f.categoryKey, governorateKey: f.governorateKey, cityKey: f.cityKey || null, maxRecords, maxBudgetEgp, confirm: true },
      })
      setRes(r)
      toast.success("الاختبار خلص")
      onDone()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setRunning(false)
      setAck(false)
    }
  }

  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-muted-foreground" aria-hidden /> اختبار حي محدود (Benchmark)
        </span>
      }
      description="طلب حقيقي واحد صغير (حد أقصى 20 سجل، مهلة 25 ثانية، من غير retries). بيصرف فلوس فعلًا وبيتسجل كتكلفة BENCHMARK. مش بيخصم من محفظة أي عميل ومش بيحفظ نتائج."
    >
      {dialog}
      {candidates.length === 0 ? (
        <p className="text-[0.8125rem] text-muted-foreground">مفيش مصادر متثبتة للاختبار.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field id="bm-prov" label="المصدر">
              <NativeSelect id="bm-prov" value={f.providerKey} onChange={(v) => setF((x) => ({ ...x, providerKey: v }))}>
                {candidates.map((r) => (
                  <option key={r.provider.key} value={r.provider.key}>
                    {r.provider.name} ({r.provider.key}){r.provider.isDemo ? " — تجريبي" : ""}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <GeoCategoryFields idPrefix="bm" categoryKey={f.categoryKey} governorateKey={f.governorateKey} cityKey={f.cityKey} onChange={(p) => setF((x) => ({ ...x, ...p }))} />
            <Field id="bm-max" label="أقصى عدد سجلات (1-20)">
              <Input id="bm-max" type="number" min={1} max={20} value={f.maxRecords} onChange={(e) => setF((x) => ({ ...x, maxRecords: e.target.value }))} />
            </Field>
            <Field id="bm-budget" label="أقصى ميزانية (ج.م)" hint="حد صارم — لو التقدير أعلى مش هيتبعت طلب">
              <Input id="bm-budget" type="number" min={0.01} max={500} step="any" value={f.maxBudgetEgp} onChange={(e) => setF((x) => ({ ...x, maxBudgetEgp: e.target.value }))} />
            </Field>
          </div>
          <div className="flex flex-col gap-3 rounded-md border border-rose-500/30 bg-rose-500/10 p-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-start gap-2 text-[0.8125rem] text-rose-200">
              <Checkbox checked={ack} onCheckedChange={(c) => setAck(c === true)} className="mt-0.5 bg-card" />
              <span>
                فاهم إن الاختبار ده بيعمل طلب حقيقي للمورد وممكن يصرف لحد <strong>{egp(Number(f.maxBudgetEgp) || 0)}</strong>، وإنه بيحترم سقوف الصرف اليومية والشهرية.
              </span>
            </label>
            <Button variant="destructive" className="shrink-0" disabled={!ack || running} onClick={start}>
              {running ? "الاختبار شغال…" : "شغّل الاختبار"}
            </Button>
          </div>

          {res ? (
            <div className="rounded-md border border-border p-3 text-[0.8125rem]">
              <p className="mb-2 text-xs font-semibold text-foreground">النتيجة (عيّنة صغيرة — مش مقياس نهائي للجودة)</p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4 [&_dd]:tabular-nums [&_dd]:text-foreground [&_dt]:text-muted-foreground">
                <dt>خام</dt>
                <dd>{res.raw}</dd>
                <dt>فريد</dt>
                <dd>{res.unique}</dd>
                <dt>مؤهل</dt>
                <dd className="font-semibold">{res.qualified}</dd>
                <dt>مكرر</dt>
                <dd>{res.duplicates}</dd>
                <dt>فيه تليفون</dt>
                <dd>{res.completeness.phone}</dd>
                <dt>فيه موقع</dt>
                <dd>{res.completeness.website}</dd>
                <dt>فيه عنوان</dt>
                <dd>{res.completeness.address}</dd>
                <dt>زمن الاستجابة</dt>
                <dd>{res.latencyMs}ms</dd>
                <dt>التكلفة</dt>
                <dd>
                  {egp(res.costEgp)} <EstimateTag>تقدير / مبلّغ من المورد</EstimateTag>
                </dd>
                <dt>لكل سجل مؤهل</dt>
                <dd>{egp(res.costPerQualifiedEgp)}</dd>
              </dl>
            </div>
          ) : null}
        </div>
      )}
    </Section>
  )
}
