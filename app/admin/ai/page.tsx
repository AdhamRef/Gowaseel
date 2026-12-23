"use client"

import { useState, type RefObject } from "react"
import useSWR from "swr"
import { AlertTriangle, Coins, KeyRound, Sparkles } from "lucide-react"
import { fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { Callout, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { StageStrip } from "@/components/admin-app/admin-stage"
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

const egp = (n: number) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n)} ج.م`

type IntKey = "maxOutputTokensPerLead" | "batchSize" | "timeoutMs" | "retryCount" | "maxLeadsPerCampaign" | "maxDeepResearchPerCampaign"
const INTS: IntFieldDef<IntKey>[] = [
  { key: "maxOutputTokensPerLead", label: "أقصى توكنز لكل عميل", min: 100, max: 4000 },
  { key: "batchSize", label: "عدد العملاء في الطلب الواحد", min: 1, max: 20, hint: "أكبر يعني أرخص، بس الخطأ بيأثر على عملاء أكتر." },
  { key: "timeoutMs", label: "مهلة الطلب (ملي ثانية)", min: 5000, max: 180000 },
  { key: "retryCount", label: "عدد مرات إعادة المحاولة", min: 0, max: 3 },
  { key: "maxLeadsPerCampaign", label: "أقصى عملاء في حملة الذكاء الاصطناعي", min: 1, max: 1000 },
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
    <div className="flex min-h-11 items-center gap-3">
      <Switch id={id} checked={checked} onCheckedChange={set} />
      <Label htmlFor={id} className="text-sm">
        {label} {checked ? "شغال" : "متوقف"}
      </Label>
    </div>
  )

  return (
    <>
      <FormSection title="التشغيل" description="إيقافه بيمنع إنشاء حملات ذكاء اصطناعي جديدة. حملات «بيانات فقط» بتفضل شغالة.">
        {toggle("ai-enabled", enabled, setEnabled, "تحليلات الذكاء الاصطناعي")}
        {toggle("ai-mock", mock, setMock, "تحليل تجريبي للحملات التجريبية")}
      </FormSection>
      <FormSection title="الموديل" description="المفتاح نفسه بيتقري من متغير البيئة على السيرفر بس، ومش بيتخزن هنا.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="الموديل" required error={errors.model} hint="مثال: gpt-5-mini">
            {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" value={model} onChange={(e) => setModel(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num" />}
          </Field>
          <Field label="رابط الـ API" required error={errors.apiBaseUrl}>
            {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" value={apiBaseUrl} onChange={(e) => setApiBaseUrl(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num" />}
          </Field>
        </div>
      </FormSection>
      <FormSection title="الأسعار والميزانيات" description="التكلفة بتتحسب من الأسعار دي وعدد الـ tokens الفعلي. الميزانية بتتراجع قبل كل طلب.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {DECS.map((d) => (
            <Field key={d.key} label={d.label} required error={errors[d.key]} hint={d.hint}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} dir="ltr" inputMode="decimal" value={decs[d.key]} onChange={(e) => setDecs((s) => ({ ...s, [d.key]: e.target.value }))} aria-invalid={invalid} aria-describedby={describedBy} className="num" />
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
      <FormSection title="البحث المتعمق" description="قراءة الصفحة الرئيسية وصفحة تواصل واحدة من موقع النشاط نفسه (بيحترم robots.txt). بيتخصم من رصيد البحث المتعمق.">
        {toggle("ai-research", research, setResearch, "البحث المتعمق")}
      </FormSection>
    </>
  )
}

type AudienceConfig = {
  aiEnabled: boolean
  model: string
  inputPricePer1MUsd: number
  outputPricePer1MUsd: number
  maxOutputTokens: number
  timeoutMs: number
  retryCount: number
  maxGenerationsPerUserPerDay: number
  maxGenerationsPerIpPerDay: number
  maxRegenerationsPerPlan: number
  cacheTtlDays: number
  maxPlansPerUser: number
}
type AudInt = "maxOutputTokens" | "timeoutMs" | "retryCount" | "maxGenerationsPerUserPerDay" | "maxGenerationsPerIpPerDay" | "maxRegenerationsPerPlan" | "cacheTtlDays" | "maxPlansPerUser"
const AUD_INTS: IntFieldDef<AudInt>[] = [
  { key: "maxOutputTokens", label: "أقصى Output tokens للخطة", min: 200, max: 2000 },
  { key: "timeoutMs", label: "مهلة الطلب (ملي ثانية)", min: 3000, max: 60000 },
  { key: "retryCount", label: "إعادة المحاولة", min: 0, max: 2 },
  { key: "maxGenerationsPerUserPerDay", label: "خطط بالذكاء الاصطناعي لكل مستخدم في اليوم", min: 1, max: 100, hint: "بعدها الخطة بتتجهز بالقواعد الثابتة مجانًا." },
  { key: "maxGenerationsPerIpPerDay", label: "خطط لكل زائر (IP) في اليوم", min: 1, max: 100 },
  { key: "maxRegenerationsPerPlan", label: "مرات إعادة التجهيز لكل خطة", min: 0, max: 20 },
  { key: "cacheTtlDays", label: "مدة الكاش المشترك (أيام)", min: 1, max: 365 },
  { key: "maxPlansPerUser", label: "أقصى خطط محفوظة للمستخدم", min: 1, max: 200 },
]
type AudDec = "inputPricePer1MUsd" | "outputPricePer1MUsd"
const AUD_DECS: { key: AudDec; label: string; min: number; max: number; hint?: string }[] = [
  { key: "inputPricePer1MUsd", label: "سعر Input لكل مليون token (USD)", min: 0, max: 1000, hint: "راجع سعر الموديل عند المزوّد." },
  { key: "outputPricePer1MUsd", label: "سعر Output لكل مليون token (USD)", min: 0, max: 1000 },
]

function AudienceForm({ initial, builder }: { initial: AudienceConfig; builder: RefObject<(() => AudienceConfig | null) | null> }) {
  const [enabled, setEnabled] = useState(initial.aiEnabled)
  const [model, setModel] = useState(initial.model)
  const [ints, setInts] = useState<Record<AudInt, string>>(() => Object.fromEntries(AUD_INTS.map((d) => [d.key, String(initial[d.key])])) as Record<AudInt, string>)
  const [decs, setDecs] = useState<Record<AudDec, string>>(() => Object.fromEntries(AUD_DECS.map((d) => [d.key, String(initial[d.key])])) as Record<AudDec, string>)
  const [errors, setErrors] = useState<Record<string, string>>({})
  builder.current = () => {
    const errs: Record<string, string> = {}
    const out: Record<string, number> = {}
    for (const d of AUD_INTS) {
      const r = validateInt(ints[d.key], d)
      if (r.error) errs[d.key] = r.error
      else out[d.key] = r.value as number
    }
    for (const d of AUD_DECS) {
      const r = validateDecimal(decs[d.key], d)
      if (r.error) errs[d.key] = r.error
      else out[d.key] = r.value as number
    }
    if (!/^[A-Za-z0-9._:-]{1,80}$/.test(model.trim())) errs.model = "اسم الموديل مش صحيح."
    setErrors(errs)
    if (Object.keys(errs).length) return null
    return { ...initial, ...out, aiEnabled: enabled, model: model.trim() } as AudienceConfig
  }
  return (
    <>
      <FormSection title="التشغيل" description="طلب واحد صغير لكل خطة جديدة فعلًا. فتح الخطة تاني أو اختيار باقة مش بيعمل أي طلب. لو الذكاء الاصطناعي متوقف، الخطة بتتجهز بالقواعد الثابتة.">
        <div className="flex min-h-11 items-center gap-3">
          <Switch id="aud-enabled" checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor="aud-enabled" className="text-sm">
            خطط الاستهداف بالذكاء الاصطناعي {enabled ? "شغالة" : "متوقفة"}
          </Label>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="الموديل" required error={errors.model} hint="موديل صغير ورخيص بيدعم JSON منظم.">
            {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" value={model} onChange={(e) => setModel(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num" />}
          </Field>
          {AUD_DECS.map((d) => (
            <Field key={d.key} label={d.label} required error={errors[d.key]} hint={d.hint}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} dir="ltr" inputMode="decimal" value={decs[d.key]} onChange={(e) => setDecs((x) => ({ ...x, [d.key]: e.target.value }))} aria-invalid={invalid} aria-describedby={describedBy} className="num" />
              )}
            </Field>
          ))}
        </div>
      </FormSection>
      <FormSection title="الحدود والكاش" description="الحدود بتحمي التكلفة من الزوار اللي مش بيكملوا. الكاش المشترك مفيهوش أي بيانات عن صاحب الخطة.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {AUD_INTS.map((d) => (
            <IntInput key={d.key} def={d} value={ints[d.key]} error={errors[d.key]} onChange={(v) => setInts((x) => ({ ...x, [d.key]: v }))} />
          ))}
        </div>
      </FormSection>
    </>
  )
}

const AI_STATUS: Record<string, string> = { PENDING: "في الانتظار", QUEUED: "في الانتظار", RUNNING: "بيتحلل", COMPLETED: "خلص", PARTIAL: "خلص جزئيًا", FAILED: "فشل", CANCELLED: "اتلغى", SKIPPED: "من غير تحليل" }

function StatusPanel() {
  const { data, error, isLoading, mutate } = useSWR<AiStatus>("/api/admin/ai", fetcher)
  if (error) return <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
  if (isLoading || !data) return <LoadingRows rows={3} />
  return (
    <div className="space-y-5">
      {!data.keyConfigured ? (
        <Callout tone="warning" title="مفتاح الـ API مش متضاف">
          ضيف <code dir="ltr" className="num">{data.keyEnvVar}</code> في متغيرات البيئة للسيرفر والـ worker. لحد ما يتضاف، حملات الذكاء الاصطناعي الحقيقية مقفولة والعملاء يقدروا يستخدموا «بيانات فقط».
        </Callout>
      ) : null}
      <StageStrip
        items={[
          { label: "حالة المفتاح", value: data.keyConfigured ? "متضاف" : "ناقص", hue: data.keyConfigured ? "emerald" : "amber", icon: <KeyRound />, hint: data.enabled ? `شغال · ${data.model}` : "التحليلات متوقفة" },
          { label: "تحليلات الشهر", value: formatNumber(data.insightsMonth), hue: "violet", icon: <Sparkles />, hint: `الإجمالي ${formatNumber(data.insightsTotal)}` },
          { label: "تكلفة الشهر", value: egp(data.month.costEgp), hue: "blue", icon: <Coins />, hint: data.costPerInsightEgp != null ? `${egp(data.costPerInsightEgp)} للتحليل` : `النهارده ${egp(data.today.costEgp)}` },
          { label: "أخطاء الشهر", value: formatNumber(data.failuresMonth), hue: data.failuresMonth ? "coral" : "slate", icon: <AlertTriangle />, hint: `${formatNumber(data.month.calls)} طلب` },
        ]}
      />
      <Panel title="الاستخدام" padded>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          {[
            ["Input tokens (الشهر)", formatNumber(data.month.inputTokens)],
            ["Output tokens (الشهر)", formatNumber(data.month.outputTokens)],
            ["التكلفة بالدولار (الشهر)", `$${data.month.costUsd.toFixed(2)}`],
            ["طلبات النهارده", formatNumber(data.today.calls)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-1 font-semibold num text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        {data.campaignsByAiStatus.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {data.campaignsByAiStatus.map((c) => (
              <StatusPill key={c.status} tone={c.status === "FAILED" ? "danger" : c.status === "COMPLETED" ? "success" : "neutral"} label={`${AI_STATUS[c.status] ?? "حالة تانية"}: ${formatNumber(c.count)}`} />
            ))}
          </div>
        ) : null}
      </Panel>
      {data.recentErrors.length ? (
        <Panel title="آخر الأخطاء" padded={false}>
          <ul className="divide-y divide-border">
            {data.recentErrors.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm">
                <span className="num text-xs" dir="ltr">
                  {e.errorCode ?? "—"} · {e.model}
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
      <PageHeader title="الذكاء الاصطناعي" description="تحليل الفرص ورسايل التواصل: الموديل، الأسعار، الميزانيات والحدود." />
      <StatusPanel />
      <ConfigEditor<AiConfig> configKey="ai" title="إعدادات الذكاء الاصطناعي" description="كل حفظ بيعمل نسخة جديدة مع سببه.">
        {({ value, builder }) => <AiForm initial={value} builder={builder} />}
      </ConfigEditor>
      <ConfigEditor<AudienceConfig> configKey="audience" title="خطط الاستهداف بعد التسجيل" description="خطة واحدة = طلب واحد صغير بحد أقصى للتوكنز. الحدود دي بتتطبق قبل أي طلب.">
        {({ value, builder }) => <AudienceForm initial={value} builder={builder} />}
      </ConfigEditor>
    </Page>
  )
}
