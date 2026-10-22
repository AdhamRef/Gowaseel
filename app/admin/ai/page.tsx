"use client"

import { useState, type RefObject } from "react"
import useSWR from "swr"
import { AlertTriangle, Coins, Cpu, KeyRound, Sparkles } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { Callout, ErrorState, KpiStrip, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Field, errorMessage } from "@/components/admin-app/shared"
import { ConfigEditor, FormSection, IntInput, validateDecimal, validateInt, type IntFieldDef } from "@/components/admin-app/config-editor"

// Mirrors server/config/defaults.ts (server re-validates everything).
interface AiConfig {
  [k: string]: unknown
  enabled: boolean
  model: string
  apiBaseUrl: string
  inputPricePer1MUsd: number
  outputPricePer1MUsd: number
  usdToEgp: number
  maxOutputTokensPerLead: number
  batchSize: number
  timeoutMs: number
  retryCount: number
  maxCostPerCampaignEgp: number
  dailyBudgetEgp: number
  monthlyBudgetEgp: number
  maxLeadsPerCampaign: number
  deepResearchEnabled: boolean
  maxDeepResearchPerCampaign: number
  mockForDemo: boolean
}

interface AiStatus {
  keyConfigured: boolean
  keyEnvVar: string
  enabled: boolean
  model: string
  today: Usage
  month: Usage
  failuresMonth: number
  insightsMonth: number
  insightsTotal: number
  costPerInsightEgp: number | null
  campaignsByAiStatus: { status: string; count: number }[]
  recentErrors: { id: string; searchJobId: string | null; model: string; errorCode: string | null; batchSize: number; createdAt: string }[]
}
interface Usage {
  calls: number
  costEgp: number
  costUsd: number
  inputTokens: number
  outputTokens: number
}

const egp = (n: number) => `${new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(n)} ج.م`

type IntKey = "maxOutputTokensPerLead" | "batchSize" | "timeoutMs" | "retryCount" | "maxLeadsPerCampaign" | "maxDeepResearchPerCampaign"
const INTS: IntFieldDef<IntKey>[] = [
  { key: "maxOutputTokensPerLead", label: "أقصى Output tokens لكل شركة", min: 100, max: 4000 },
  { key: "batchSize", label: "عدد الشركات في الطلب الواحد (Batch)", min: 1, max: 20, hint: "أكبر = أرخص، بس الخطأ بيأثر على شركات أكتر." },
  { key: "timeoutMs", label: "مهلة الطلب (ملي ثانية)", min: 5000, max: 180000 },
  { key: "retryCount", label: "عدد مرات إعادة المحاولة", min: 0, max: 3 },
  { key: "maxLeadsPerCampaign", label: "أقصى شركات في حملة الذكاء الاصطناعي", min: 1, max: 1000 },
  { key: "maxDeepResearchPerCampaign", label: "أقصى بحث متعمق في الحملة", min: 0, max: 200 },
]
type DecKey = "inputPricePer1MUsd" | "outputPricePer1MUsd" | "usdToEgp" | "maxCostPerCampaignEgp" | "dailyBudgetEgp" | "monthlyBudgetEgp"
const DECS: { key: DecKey; label: string; min: number; max: number; hint?: string }[] = [
  { key: "inputPricePer1MUsd", label: "سعر Input لكل مليون token (USD)", min: 0, max: 1000, hint: "راجع صفحة أسعار المزوّد — مش بنفترض سعر ثابت." },
  { key: "outputPricePer1MUsd", label: "سعر Output لكل مليون token (USD)", min: 0, max: 1000 },
  { key: "usdToEgp", label: "سعر الدولار بالجنيه", min: 1, max: 1000 },
  { key: "maxCostPerCampaignEgp", label: "أقصى تكلفة للحملة (ج.م)", min: 0, max: 1_000_000, hint: "0 = من غير حد." },
  { key: "dailyBudgetEgp", label: "الميزانية اليومية (ج.م)", min: 0, max: 10_000_000, hint: "0 = من غير حد." },
  { key: "monthlyBudgetEgp", label: "الميزانية الشهرية (ج.م)", min: 0, max: 100_000_000, hint: "0 = من غير حد." },
]

function AiForm({ initial, builder }: { initial: AiConfig; builder: RefObject<(() => AiConfig | null) | null> }) {
  const [enabled, setEnabled] = useState(initial.enabled)
  const [research, setResearch] = useState(initial.deepResearchEnabled)
  const [mock, setMock] = useState(initial.mockForDemo)
  const [model, setModel] = useState(initial.model)
  const [apiBaseUrl, setApiBaseUrl] = useState(initial.apiBaseUrl)
  const [ints, setInts] = useState<Record<IntKey, string>>(() => Object.fromEntries(INTS.map((d) => [d.key, String(initial[d.key])])) as Record<IntKey, string>)
  const [decs, setDecs] = useState<Record<DecKey, string>>(() => Object.fromEntries(DECS.map((d) => [d.key, String(initial[d.key])])) as Record<DecKey, string>)
  const [errors, setErrors] = useState<Record<string, string>>({})

  builder.current = () => {
    const errs: Record<string, string> = {}
    const out: Record<string, number> = {}
    for (const d of INTS) {
      const r = validateInt(ints[d.key], d)
      if (r.error) errs[d.key] = r.error
      else out[d.key] = r.value as number
    }
    for (const d of DECS) {
      const r = validateDecimal(decs[d.key], d)
      if (r.error) errs[d.key] = r.error
      else out[d.key] = r.value as number
    }
    if (!/^[A-Za-z0-9._:-]{1,80}$/.test(model.trim())) errs.model = "اسم الموديل مش صحيح."
    try {
      const u = new URL(apiBaseUrl.trim())
      if (u.protocol !== "https:") errs.apiBaseUrl = "لازم https."
    } catch {
      errs.apiBaseUrl = "رابط مش صحيح."
    }
    setErrors(errs)
    if (Object.keys(errs).length) return null
    return { ...initial, ...out, enabled, deepResearchEnabled: research, mockForDemo: mock, model: model.trim(), apiBaseUrl: apiBaseUrl.trim() } as AiConfig
  }

  const toggle = (id: string, checked: boolean, set: (v: boolean) => void, label: string) => (
    <div className="flex h-9 items-center gap-3">
      <Switch id={id} checked={checked} onCheckedChange={set} />
      <Label htmlFor={id} className="text-[0.8125rem]">
        {label} {checked ? "شغال" : "متوقف"}
      </Label>
    </div>
  )

  return (
    <>
      <FormSection title="التشغيل" description="إيقافه بيمنع إنشاء حملات ذكاء اصطناعي جديدة. حملات «بيانات فقط» بتفضل شغالة.">
        {toggle("ai-enabled", enabled, setEnabled, "تحليلات الذكاء الاصطناعي")}
        {toggle("ai-mock", mock, setMock, "تحليل تجريبي للحملات التجريبية (Demo)")}
      </FormSection>
      <FormSection title="الموديل" description="المفتاح نفسه بيتقري من متغير البيئة على السيرفر بس، ومش بيتخزن هنا.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="الموديل" required error={errors.model} hint="مثال: gpt-5-mini">
            {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" value={model} onChange={(e) => setModel(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="font-mono" />}
          </Field>
          <Field label="API base URL" required error={errors.apiBaseUrl}>
            {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" value={apiBaseUrl} onChange={(e) => setApiBaseUrl(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="font-mono" />}
          </Field>
        </div>
      </FormSection>
      <FormSection title="الأسعار والميزانيات" description="التكلفة بتتحسب من الأسعار دي وعدد الـ tokens الفعلي. الميزانية بتتراجع قبل كل طلب.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {DECS.map((d) => (
            <Field key={d.key} label={d.label} required error={errors[d.key]} hint={d.hint}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} dir="ltr" inputMode="decimal" value={decs[d.key]} onChange={(e) => setDecs((s) => ({ ...s, [d.key]: e.target.value }))} aria-invalid={invalid} aria-describedby={describedBy} className="tabular-nums" />
              )}
            </Field>
          ))}
        </div>
      </FormSection>
      <FormSection title="الحدود" description="حدود الحملة الواحدة والطلبات.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {INTS.map((d) => (
            <IntInput key={d.key} def={d} value={ints[d.key]} error={errors[d.key]} onChange={(v) => setInts((s) => ({ ...s, [d.key]: v }))} />
          ))}
        </div>
      </FormSection>
      <FormSection title="البحث المتعمق" description="قراءة الصفحة الرئيسية وصفحة تواصل واحدة من موقع الشركة نفسها (بيحترم robots.txt). بيتخصم من رصيد البحث المتعمق.">
        {toggle("ai-research", research, setResearch, "البحث المتعمق")}
      </FormSection>
    </>
  )
}

function StatusPanel() {
  const { data, error, isLoading, mutate } = useSWR<AiStatus>("/api/admin/ai", fetcher)
  if (error) return <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
  if (isLoading || !data) return <LoadingRows rows={3} />
  return (
    <div className="space-y-5">
      {!data.keyConfigured ? (
        <Callout tone="warning" title="مفتاح الـ API مش متضاف">
          ضيف <code dir="ltr" className="font-mono">{data.keyEnvVar}</code> في متغيرات البيئة للسيرفر والـ worker. لحد ما يتضاف، حملات الذكاء الاصطناعي الحقيقية مقفولة والعملاء يقدروا يستخدموا «بيانات فقط».
        </Callout>
      ) : null}
      <KpiStrip
        items={[
          { label: "حالة المفتاح", value: data.keyConfigured ? "متضاف" : "ناقص", hue: data.keyConfigured ? "emerald" : "amber", icon: <KeyRound />, hint: data.enabled ? `شغال · ${data.model}` : "التحليلات متوقفة" },
          { label: "تحليلات الشهر", value: formatNumber(data.insightsMonth), hue: "violet", icon: <Sparkles />, hint: `الإجمالي ${formatNumber(data.insightsTotal)}` },
          { label: "تكلفة الشهر", value: egp(data.month.costEgp), hue: "blue", icon: <Coins />, hint: data.costPerInsightEgp != null ? `${egp(data.costPerInsightEgp)} للتحليل` : `النهارده ${egp(data.today.costEgp)}` },
          { label: "أخطاء الشهر", value: formatNumber(data.failuresMonth), hue: data.failuresMonth ? "coral" : "slate", icon: <AlertTriangle />, hint: `${formatNumber(data.month.calls)} طلب` },
        ]}
      />
      <Panel title="الاستخدام" padded>
        <dl className="grid grid-cols-2 gap-4 text-[0.8125rem] sm:grid-cols-4">
          {[
            ["Input tokens (الشهر)", formatNumber(data.month.inputTokens)],
            ["Output tokens (الشهر)", formatNumber(data.month.outputTokens)],
            ["التكلفة بالدولار (الشهر)", `$${data.month.costUsd.toFixed(2)}`],
            ["طلبات النهارده", formatNumber(data.today.calls)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        {data.campaignsByAiStatus.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {data.campaignsByAiStatus.map((c) => (
              <StatusPill key={c.status} tone={c.status === "FAILED" ? "danger" : c.status === "COMPLETED" ? "success" : "neutral"} label={`${c.status}: ${formatNumber(c.count)}`} />
            ))}
          </div>
        ) : null}
      </Panel>
      {data.recentErrors.length ? (
        <Panel title="آخر الأخطاء" padded={false}>
          <ul className="divide-y divide-border">
            {data.recentErrors.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[0.8125rem]">
                <span className="font-mono text-xs" dir="ltr">
                  {e.errorCode ?? "ERROR"} · {e.model} · batch {e.batchSize}
                </span>
                <span className="text-xs text-muted-foreground">{formatDate(e.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  )
}

export default function AdminAiPage() {
  return (
    <Page>
      <PageHeader title="الذكاء الاصطناعي" icon={<Cpu />} hue="violet" description="تحليل الفرص ورسايل التواصل: الموديل، الأسعار، الميزانيات والحدود." />
      <StatusPanel />
      <ConfigEditor<AiConfig> configKey="ai" title="إعدادات الذكاء الاصطناعي" description="كل حفظ بيعمل نسخة جديدة مع سببه.">
        {({ value, builder }) => <AiForm initial={value} builder={builder} />}
      </ConfigEditor>
    </Page>
  )
}
