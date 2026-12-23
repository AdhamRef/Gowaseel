"use client"

import { useState, type FormEvent } from "react"
import { SOURCE_LABELS } from "./data-center/source-labels"
import useSWR from "swr"
import { toast } from "sonner"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { BarChart3, CheckCircle2, CircleDollarSign, Coins, Package, Receipt } from "lucide-react"
import { Callout, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill, type Tone } from "@/components/kit"
import { StageStrip } from "@/components/admin-app/admin-stage"
import { DataTable } from "@/components/admin-app/auto-table"
import { AdminTabs } from "@/components/admin-app/admin-tabs"
import { cn } from "@/lib/utils"
import { EstimateTag, Field, NativeSelect, Note, Pill, WARNING_LABELS, egp, errMsg, parseNum, pct } from "./shared"
import type { ProvidersResponse } from "./types"

interface CostSummary {
  label: string
  days: number
  waterfall: {
    discoveryEstimateEgp: number
    benchmarkEgp: number
    retries: number
    detailCalls: number
    enrichmentCalls: number
    infrastructureEstimateEgp: number
    paymentCostPct: number
    invoicedEgp: number
    estimateVsInvoiceDeltaEgp: number | null
  }
  deliveredRecords: number
  uniqueQualified: number
  effectiveCostPerQualifiedEgp: number | null
  revenueApprovedEgp: number
  approvedOrders: number
  byProvider: { providerKey: string; kind: string; costEgp: number; raw: number; qualified: number }[]
  packages: { key: string; name: string; priceEgp: number; credits: number; enabled?: boolean; records: number; revenue: number; cost: number | null; margin: number | null; marginPct: number | null; warnings: string[] }[]
  invoices: { id: string; providerKey: string; costVendor: number; currency: string; fxRateToEgp: number; costEgp: number; note: string | null; createdAt: string }[]
  warnings: string[]
  targetGrossMarginPct: number
}

const KIND_LABEL: Record<string, { label: string; tone: Tone }> = {
  USAGE: { label: "استهلاك (تقدير)", tone: "brand" },
  INVOICE: { label: "فاتورة فعلية", tone: "success" },
  BENCHMARK: { label: "اختبار", tone: "warning" },
  ESTIMATE: { label: "ESTIMATE — تقدير", tone: "brand" },
}

const end = (s: string) => (
  <span key={s} className="block text-end">
    {s}
  </span>
)

function warningText(w: string) {
  const [code, rest] = w.split(":")
  return `${WARNING_LABELS[code] ?? "تنبيه من السيرفر"}${rest ? `: ${rest.split(",").map((k) => SOURCE_LABELS[k.trim()] ?? k.trim()).join("، ")}` : ""}`
}

export function ProviderCostsConsole() {
  const [days, setDays] = useState(30)
  const { data, error, isLoading, mutate } = useSWR<CostSummary>(`/api/admin/provider-costs?days=${days}`, fetcher)

  return (
    <Page>
      <PageHeader
        title="التكاليف والهوامش"
        description="مقاييس داخلية للإدارة بس — مش بتظهر للعملاء."
        actions={
          <AdminTabs
            label="الفترة"
            value={String(days) as "7" | "30" | "90"}
            onChange={(v) => setDays(Number(v))}
            options={[7, 30, 90].map((d) => ({ value: String(d) as "7" | "30" | "90", label: `آخر ${d} يوم` }))}
          />
        }
      />
      <Note tone="info">
        <strong>داخلي فقط.</strong> الاستهلاك تقدير من معادلة التكلفة اللي انت ضابطها، أو المبلغ اللي المورد بيبلّغ بيه. والفواتير هي اللي انت سجلتها بنفسك. التقديرات مش بتغيّر الفواتير ومش بتعني
        إن أسعار المورد اتغيرت.
      </Note>

      {error ? (
        <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <LoadingRows rows={6} />
      ) : (
        <CostsBody data={data} onInvoice={() => mutate()} />
      )}
    </Page>
  )
}

function CostsBody({ data, onInvoice }: { data: CostSummary; onInvoice: () => void }) {
  const w = data.waterfall
  const paymentCostEgp = (data.revenueApprovedEgp * w.paymentCostPct) / 100
  const totalEstimate = w.discoveryEstimateEgp + w.benchmarkEgp + w.infrastructureEstimateEgp + paymentCostEgp
  const steps: { label: string; value: string; tag?: string }[] = [
    { label: "جمع البيانات وتفاصيلها وإعادة المحاولات", value: egp(w.discoveryEstimateEgp), tag: "تقدير" },
    { label: "اختبارات المصادر", value: egp(w.benchmarkEgp), tag: "تقدير" },
    { label: "تقدير البنية التحتية (سجلات مسلّمة × تكلفة السجل)", value: egp(w.infrastructureEstimateEgp), tag: "تقدير" },
    { label: `تكلفة الدفع/الإدارة (${pct(w.paymentCostPct)} من الإيراد المعتمد)`, value: egp(paymentCostEgp), tag: "تقدير" },
  ]

  return (
    <>
      {data.warnings.length ? (
        <div role="alert">
          <Callout tone="danger" title="تنبيهات التكلفة">
            <ul className="space-y-0.5">
              {data.warnings.map((x) => (
                <li key={x}>{warningText(x)}</li>
              ))}
            </ul>
          </Callout>
        </div>
      ) : null}

      <StageStrip
        items={[
          { label: "التكلفة الفعلية لكل نشاط مؤهل", value: data.effectiveCostPerQualifiedEgp === null ? "—" : egp(data.effectiveCostPerQualifiedEgp), hue: "coral", icon: <Coins />, hint: "تقدير داخلي" },
          { label: "نتائج مؤهلة فريدة", value: formatNumber(data.uniqueQualified), hue: "emerald", icon: <CheckCircle2 />, hint: `سجلات مسلّمة (غير تجريبية): ${formatNumber(data.deliveredRecords)}` },
          { label: "إيراد مدفوعات معتمدة", value: egp(data.revenueApprovedEgp), hue: "blue", icon: <CircleDollarSign />, hint: `${formatNumber(data.approvedOrders)} طلب معتمد` },
          { label: "فواتير الموردين الفعلية", value: egp(w.invoicedEgp), hue: "plum", icon: <Receipt />, hint: w.estimateVsInvoiceDeltaEgp !== null ? `الفرق عن التقدير: ${egp(w.estimateVsInvoiceDeltaEgp)}` : "مفيش فواتير متسجلة في الفترة" },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <Panel title={<span className="flex items-center gap-2">التكلفة خطوة خطوة <EstimateTag /></span>} description="أرقام داخلية: تقدير من المعادلات، والفواتير اللي سجلتها.">
          <ol className="-mx-5 -mt-5 divide-y divide-border text-sm sm:-mx-6 sm:-mt-6">
            {steps.map((s) => (
              <li key={s.label} className="flex items-center justify-between gap-3 px-5 py-2.5">
                <span className="text-foreground">
                  {s.label} {s.tag ? <span className="text-xs text-muted-foreground">({s.tag})</span> : null}
                </span>
                <span className="shrink-0 font-medium num">{s.value}</span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 bg-muted px-5 py-2.5 font-semibold">
              <span>إجمالي التكلفة التقديرية</span>
              <span className="num">{egp(totalEstimate)}</span>
            </li>
            <li className="flex items-center justify-between gap-3 px-5 py-2.5 text-success-ink">
              <span>فواتير فعلية متسجلة (منفصلة عن التقدير)</span>
              <span className="shrink-0 font-medium num">{egp(w.invoicedEgp)}</span>
            </li>
          </ol>
          <div className="-mx-5 border-t border-border px-5 pt-3 sm:-mx-6 sm:px-6">
            <p className="text-xs text-muted-foreground">
              إعادة محاولات {formatNumber(w.retries)} · طلبات تفاصيل {formatNumber(w.detailCalls)} · طلبات إثراء {formatNumber(w.enrichmentCalls)} (تكلفتها محسوبة فوق).
            </p>
          </div>
        </Panel>

        <Panel title="المعادلة" description="إزاي بنحسب التكلفة الفعلية لكل نشاط مؤهل.">
          <p className="rounded-md bg-muted px-3 py-2.5 text-meta text-foreground">
            تكلفة النشاط المؤهل = تكلفة جمع البيانات كلها ÷ عدد الأنشطة المؤهلة اللي اتسلّمت من غير تكرار
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            = {egp(w.discoveryEstimateEgp)} ÷ {formatNumber(data.uniqueQualified)} ={" "}
            <strong className="text-foreground">{data.effectiveCostPerQualifiedEgp === null ? "لسه مفيش أنشطة مؤهلة" : egp(data.effectiveCostPerQualifiedEgp)}</strong>
          </p>
        </Panel>
      </div>

      <Panel title="التكلفة حسب المصدر" description="الاستهلاك والفواتير والاختبارات كل واحد لوحده، وما ينفعش يتجمعوا.">
        {data.byProvider.length === 0 ? (
          <EmptyState icon={<BarChart3 />} title="مفيش أحداث تكلفة في الفترة دي" />
        ) : (
          <DataTable caption="التكلفة حسب المصدر" head={["المصدر", "النوع", end("التكلفة"), end("خام"), end("مؤهل"), end("لكل مؤهل")]}>
            {[...data.byProvider]
              .sort((a, b) => a.providerKey.localeCompare(b.providerKey) || a.kind.localeCompare(b.kind))
              .map((r) => (
                <tr key={`${r.providerKey}-${r.kind}`}>
                  <td className="num text-xs">
                    <span dir="ltr">{r.providerKey}</span>
                  </td>
                  <td>
                    <Pill tone={KIND_LABEL[r.kind]?.tone}>{KIND_LABEL[r.kind]?.label ?? r.kind}</Pill>
                  </td>
                  <td className="text-end font-medium num">{egp(r.costEgp)}</td>
                  <td className="text-end num">{r.kind === "INVOICE" ? "—" : formatNumber(r.raw)}</td>
                  <td className="text-end num">{r.kind === "INVOICE" ? "—" : formatNumber(r.qualified)}</td>
                  <td className="text-end num">{r.kind === "INVOICE" ? "—" : r.qualified > 0 ? egp(r.costEgp / r.qualified) : "—"}</td>
                </tr>
              ))}
          </DataTable>
        )}
      </Panel>

      <Panel
        title={<span className="flex items-center gap-2">هامش الباقات <EstimateTag /></span>}
        description={`لو كل رصيد الباقة اتصرف على سجلات بالتكلفة الملاحظة. الهامش المستهدف ${pct(data.targetGrossMarginPct)}. الإيراد بعد خصم تكلفة الدفع.`}
      >
        {data.packages.length === 0 ? (
          <EmptyState icon={<Package />} title="مفيش باقات" />
        ) : (
          <DataTable
            className="[&_table]:min-w-[51.25rem]"
            caption="هامش الباقات"
            head={["الباقة", end("السعر"), end("رصيد العملاء"), end("سجلات"), end("إيراد صافي"), end("التكلفة"), end("الهامش"), "تحذيرات"]}
          >
            {data.packages.map((p) => (
              <tr key={p.key} className={p.warnings.length ? "bg-destructive-soft" : undefined}>
                <td className="text-foreground">
                  {p.name} {p.enabled === false ? <StatusPill label="متوقفة" tone="neutral" /> : null}
                </td>
                <td className="text-end num">{egp(p.priceEgp)}</td>
                <td className="text-end num">{formatNumber(p.credits)}</td>
                <td className="text-end num">{formatNumber(p.records)}</td>
                <td className="text-end num">{egp(p.revenue)}</td>
                <td className="text-end num">{p.cost === null ? "—" : egp(p.cost)}</td>
                <td className={cn("text-end num", p.warnings.includes("BELOW_TARGET_MARGIN") && "font-semibold text-destructive-ink")}>
                  {p.margin === null ? "—" : `${egp(p.margin)} (${pct(p.marginPct)})`}
                </td>
                <td className="whitespace-normal text-xs font-medium text-destructive-ink">{p.warnings.map((x) => WARNING_LABELS[x] ?? x).join("، ") || <span className="font-normal text-muted-foreground">—</span>}</td>
              </tr>
            ))}
          </DataTable>
        )}
        <p className="mt-3 text-xs text-muted-foreground">أمثلة الهامش افتراضية مبنية على التكلفة الملاحظة — مش عروض أسعار حية، وأسعار الموردين والتغطية ونسبة التكرار بتتغير.</p>
      </Panel>

      <InvoiceSection invoices={data.invoices} onSaved={onInvoice} />
    </>
  )
}

function InvoiceSection({ invoices, onSaved }: { invoices: CostSummary["invoices"]; onSaved: () => void }) {
  const { data: prov } = useSWR<ProvidersResponse>("/api/admin/providers", fetcher, { revalidateOnFocus: false })
  const providers = prov?.providers.map((r) => r.provider) ?? []
  const [f, setF] = useState({ providerKey: "", costVendor: "", currency: "USD", fxRateToEgp: "", note: "" })
  const [saving, setSaving] = useState(false)

  const pickProvider = (k: string) => {
    const p = providers.find((x) => x.key === k)
    setF((x) => ({ ...x, providerKey: k, currency: p?.currency ?? x.currency, fxRateToEgp: p ? String(p.fxRateToEgp) : x.fxRateToEgp }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const costVendor = parseNum(f.costVendor)
    const fx = parseNum(f.fxRateToEgp)
    if (!f.providerKey) return toast.error("اختار المصدر")
    if (costVendor === undefined || costVendor < 0) return toast.error("المبلغ مش صحيح")
    if (f.currency.trim().length !== 3) return toast.error("العملة لازم 3 حروف")
    if (fx === undefined || fx <= 0) return toast.error("سعر الصرف مش صحيح")
    if (!f.note.trim()) return toast.error("اكتب رقم الفاتورة أو الفترة في الملاحظة")
    setSaving(true)
    try {
      await api("/api/admin/provider-costs", { method: "POST", body: { providerKey: f.providerKey, costVendor, currency: f.currency.trim().toUpperCase(), fxRateToEgp: fx, note: f.note.trim() } })
      toast.success("الفاتورة اتسجلت")
      setF((x) => ({ ...x, costVendor: "", note: "" }))
      onSaved()
    } catch (e2) {
      toast.error(errMsg(e2))
    } finally {
      setSaving(false)
    }
  }

  const fxNum = parseNum(f.fxRateToEgp)
  const amt = parseNum(f.costVendor)

  return (
    <Panel title="فواتير الموردين الفعلية" description="سجّل المبلغ المفوتر فعلًا من المورد عشان تقارنه بالتقديرات. ده مش بيعدّل أي تقدير." padded={false}>
      <form onSubmit={submit} className="grid gap-3 border-b border-border bg-muted p-4 sm:grid-cols-4 sm:items-start">
        <Field id="inv-prov" label="المصدر">
          <NativeSelect id="inv-prov" value={f.providerKey} onChange={pickProvider}>
            <option value="">اختار…</option>
            {providers.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name} ({p.key})
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="inv-amt" label="المبلغ بعملة المورد">
          <Input id="inv-amt" type="number" min={0} step="any" className="bg-card num" value={f.costVendor} onChange={(e) => setF((x) => ({ ...x, costVendor: e.target.value }))} />
        </Field>
        <Field id="inv-cur" label="العملة">
          <Input id="inv-cur" maxLength={3} className="bg-card num" value={f.currency} onChange={(e) => setF((x) => ({ ...x, currency: e.target.value.toUpperCase() }))} />
        </Field>
        <Field id="inv-fx" label="سعر الصرف لـ ج.م" hint={amt !== undefined && fxNum ? `= ${egp(amt * fxNum)}` : undefined}>
          <Input id="inv-fx" type="number" min={0} step="any" className="bg-card num" value={f.fxRateToEgp} onChange={(e) => setF((x) => ({ ...x, fxRateToEgp: e.target.value }))} />
        </Field>
        <div className="sm:col-span-4">
          <Field id="inv-note" label="ملاحظة (رقم الفاتورة / الفترة)">
            <Textarea id="inv-note" rows={2} maxLength={500} className="bg-card" value={f.note} onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))} />
          </Field>
        </div>
        <div className="sm:col-span-4">
          <Button type="submit" disabled={saving}>
            {saving ? "بيتسجل…" : "سجّل فاتورة فعلية"}
          </Button>
        </div>
      </form>

      <div className="p-5 sm:p-6">
        {invoices.length === 0 ? (
          <EmptyState icon={<Receipt />} title="مفيش فواتير في الفترة دي" />
        ) : (
          <DataTable caption="فواتير الموردين" head={["التاريخ", "المصدر", end("المبلغ"), end("سعر الصرف"), end("بالجنيه"), "ملاحظة"]}>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(i.createdAt)}</td>
                <td className="num text-xs">
                  <span dir="ltr">{i.providerKey}</span>
                </td>
                <td className="text-end num">
                  <span dir="ltr">
                    {i.costVendor} {i.currency}
                  </span>
                </td>
                <td className="text-end num">{i.fxRateToEgp}</td>
                <td className="text-end font-medium num">{egp(i.costEgp)}</td>
                <td className="max-w-64 whitespace-normal text-xs text-muted-foreground">{i.note}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </div>
    </Panel>
  )
}
