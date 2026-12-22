"use client"

import { useState, type RefObject } from "react"
import { Callout, Page, PageHeader } from "@/components/kit"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { AdminTabs } from "@/components/admin-app/admin-tabs"
import { SupportSettings } from "@/components/admin-app/support-form"
import { Field } from "@/components/admin-app/shared"
import { ConfigEditor, FormSection, IntInput, validateDecimal, validateInt, type IntFieldDef } from "@/components/admin-app/config-editor"

// Mirrors server/config/defaults.ts (server re-validates everything).
interface VodafoneCashConfig {
  [k: string]: unknown
  enabled: boolean
  destinationNumber: string
  recipientName: string
  instructionsAr: string
  supportTextAr: string
  orderExpiryHours: number
  maxScreenshotBytes: number
  maxScreenshotDimension: number
  allowedMimeTypes: Array<"image/jpeg" | "image/png" | "image/webp">
  maxSubmissionsPerOrder: number
  screenshotRetentionDays: number
}

interface SearchConfig {
  [k: string]: unknown
  creditsPerRecord: number
  unlockCostCredits: number
  maxRequestedPerJob: number
  maxActiveJobsPerUser: number
  maxJobsPerUserPerDay: number
  trialPreviewLimit: number
  maxTrialJobsPerDay: number
  maxTrialsPerIpPerDay: number
  postFilterMaxFactor: number
  qualificationAnyOf: Array<"phone" | "website" | "email">
  minCoverageScore: number
  exportExpiryHours: number
  maxExportsPerUserPerDay: number
  enrichmentEnabled: boolean
  cacheFreshnessDays: number
  evidenceRetentionDays: number
  statusMaxAgeDays: number
  reviewRecentDays: number
  lowMatchThreshold: number
  minMatchScore: number
  minContactabilityScore: number
  reviewRecencyEnabled: boolean
  reviewMaxChecksPerJob: number
  reviewsPerCheck: number
  reviewRefreshDays: number
  reviewFailedRetryHours: number
  reviewFreeQuotaPerMonth: number
  websiteCheckEnabled: boolean
  websiteCheckRefreshDays: number
}

type Builder<T> = RefObject<(() => T | null) | null>

const MIME_OPTIONS: Array<{ value: VodafoneCashConfig["allowedMimeTypes"][number]; label: string }> = [
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/png", label: "PNG" },
  { value: "image/webp", label: "WebP" },
]

type VfIntKey = "orderExpiryHours" | "maxScreenshotDimension" | "maxSubmissionsPerOrder" | "screenshotRetentionDays"
const VF_INTS: IntFieldDef<VfIntKey>[] = [
  { key: "orderExpiryHours", label: "صلاحية الطلب (ساعات)", min: 1, max: 336 },
  { key: "maxScreenshotDimension", label: "أقصى طول/عرض للصورة (بكسل)", min: 200, max: 12000 },
  { key: "maxSubmissionsPerOrder", label: "أقصى عدد مرات رفع إثبات للطلب", min: 1, max: 20 },
  { key: "screenshotRetentionDays", label: "مدة الاحتفاظ بالصور (أيام)", min: 1, max: 3650, hint: "بعدها الصورة بتتمسح ويفضل بس بصمتها وبيانات المراجعة." },
]

function VodafoneForm({ initial, builder }: { initial: VodafoneCashConfig; builder: Builder<VodafoneCashConfig> }) {
  const [enabled, setEnabled] = useState(initial.enabled)
  const [destinationNumber, setDestinationNumber] = useState(initial.destinationNumber)
  const [recipientName, setRecipientName] = useState(initial.recipientName)
  const [instructionsAr, setInstructionsAr] = useState(initial.instructionsAr)
  const [supportTextAr, setSupportTextAr] = useState(initial.supportTextAr)
  const [mb, setMb] = useState(String(initial.maxScreenshotBytes / 1_000_000))
  const [mimes, setMimes] = useState(initial.allowedMimeTypes)
  const [ints, setInts] = useState<Record<VfIntKey, string>>(() => Object.fromEntries(VF_INTS.map((d) => [d.key, String(initial[d.key])])) as Record<VfIntKey, string>)
  const [errors, setErrors] = useState<Record<string, string>>({})

  builder.current = () => {
    const errs: Record<string, string> = {}
    const out: Partial<VodafoneCashConfig> = {}
    for (const d of VF_INTS) {
      const r = validateInt(ints[d.key], d)
      if (r.error) errs[d.key] = r.error
      else out[d.key] = r.value
    }
    const mbr = validateDecimal(mb, { min: 0.05, max: 15 })
    if (mbr.error) errs.mb = mbr.error
    const dest = destinationNumber.trim()
    if (enabled && !/^01[0-9]{9}$/.test(dest.replace(/\s+/g, ""))) errs.destinationNumber = "لازم رقم محفظة مصري صحيح (11 رقم يبدأ بـ 01) قبل تفعيل الدفع."
    if (dest.length > 32) errs.destinationNumber = "الرقم طويل زيادة."
    if (enabled && !recipientName.trim()) errs.recipientName = "اسم المستلم مطلوب قبل تفعيل الدفع."
    if (recipientName.length > 120) errs.recipientName = "الاسم طويل زيادة (120 حرف بالكتير)."
    if (instructionsAr.length > 4000) errs.instructionsAr = "التعليمات طويلة زيادة (4000 حرف بالكتير)."
    if (supportTextAr.length > 1000) errs.supportTextAr = "النص طويل زيادة (1000 حرف بالكتير)."
    if (mimes.length === 0) errs.mimes = "اختار نوع صورة واحد على الأقل."
    setErrors(errs)
    if (Object.keys(errs).length) return null
    return {
      ...initial,
      ...out,
      enabled,
      destinationNumber: dest.replace(/\s+/g, ""),
      recipientName: recipientName.trim(),
      instructionsAr,
      supportTextAr,
      maxScreenshotBytes: Math.round((mbr.value as number) * 1_000_000),
      allowedMimeTypes: mimes,
    } as VodafoneCashConfig
  }

  return (
    <>
      <div className="px-5 py-4 sm:px-6">
        <Callout tone="info">
          التغييرات هنا بتأثر على <strong>الطلبات الجديدة بس</strong>. الطلبات الموجودة محتفظة بنسختها (رقم المحفظة والاسم والمبلغ) وقت إنشائها.
        </Callout>
      </div>

      <FormSection title="حالة الدفع" description="إيقافه بيخفي الدفع بفودافون كاش من صفحة الشراء.">
        <div className="flex min-h-11 items-center gap-3">
          <Switch id="vf-enabled" checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor="vf-enabled" className="text-sm">
            الدفع بفودافون كاش {enabled ? "شغال" : "متوقف"}
          </Label>
        </div>
      </FormSection>

      <FormSection title="المحفظة المستلمة" description="الرقم والاسم اللي بيظهروا للعميل وقت التحويل.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="رقم المحفظة المستلمة" error={errors.destinationNumber} hint="الرقم اللي العملاء هيحوّلوا عليه.">
            {({ id, describedBy, invalid }) => (
              <Input id={id} dir="ltr" inputMode="tel" maxLength={32} value={destinationNumber} onChange={(e) => setDestinationNumber(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} placeholder="01xxxxxxxxx" className="num" />
            )}
          </Field>
          <Field label="اسم المستلم الظاهر" error={errors.recipientName}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} maxLength={120} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />
            )}
          </Field>
        </div>
      </FormSection>

      <FormSection title="النصوص" description="تعليمات التحويل ونص المساعدة اللي العميل بيشوفهم.">
        <Field label="تعليمات التحويل (بالعربي)" error={errors.instructionsAr}>
          {({ id, describedBy, invalid }) => (
            <Textarea id={id} rows={6} maxLength={4000} value={instructionsAr} onChange={(e) => setInstructionsAr(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />
          )}
        </Field>
        <Field label="نص الدعم والمساعدة" error={errors.supportTextAr}>
          {({ id, describedBy, invalid }) => (
            <Textarea id={id} rows={2} maxLength={1000} value={supportTextAr} onChange={(e) => setSupportTextAr(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />
          )}
        </Field>
      </FormSection>

      <FormSection title="الإثبات والصور" description="حدود رفع صور إثبات التحويل ومدة الاحتفاظ بيها.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="أقصى حجم للصورة (ميجابايت)" required error={errors.mb} hint="من 0.05 لـ 15 ميجابايت">
            {({ id, describedBy, invalid }) => (
              <Input id={id} dir="ltr" inputMode="decimal" value={mb} onChange={(e) => setMb(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num" />
            )}
          </Field>
          {VF_INTS.map((d) => (
            <IntInput key={d.key} def={d} value={ints[d.key]} error={errors[d.key]} onChange={(v) => setInts((s) => ({ ...s, [d.key]: v }))} />
          ))}
        </div>

        <fieldset className="space-y-2" aria-describedby={errors.mimes ? "mimes-err" : undefined}>
          <legend className="text-sm font-medium text-foreground">أنواع الصور المسموحة</legend>
          <div className="flex flex-wrap gap-4">
            {MIME_OPTIONS.map((m) => (
              <div key={m.value} className="flex min-h-11 items-center gap-2.5">
                <Checkbox
                  id={`mime-${m.value}`}
                  checked={mimes.includes(m.value)}
                  aria-invalid={!!errors.mimes}
                  onCheckedChange={(c) => setMimes((s) => (c === true ? [...new Set([...s, m.value])] : s.filter((x) => x !== m.value)))}
                />
                <Label htmlFor={`mime-${m.value}`} className="num text-sm">
                  {m.label}
                </Label>
              </div>
            ))}
          </div>
          {errors.mimes ? (
            <p id="mimes-err" className="text-xs font-medium text-destructive-ink">
              {errors.mimes}
            </p>
          ) : null}
        </fieldset>
      </FormSection>
    </>
  )
}

const SEARCH_INTS: IntFieldDef<string>[] = [
  { key: "creditsPerRecord", label: "رصيد كل عميل بيتسلّم", min: 1, max: 100 },
  { key: "unlockCostCredits", label: "تكلفة فتح نتيجة (من رصيد العملاء)", min: 1, max: 100 },
  { key: "maxRequestedPerJob", label: "أقصى عدد نتائج في البحث الواحد", min: 1, max: 5000 },
  { key: "maxActiveJobsPerUser", label: "أقصى حملات شغالة في نفس الوقت للمستخدم", min: 1, max: 20 },
  { key: "maxJobsPerUserPerDay", label: "أقصى حملات للمستخدم في اليوم", min: 1, max: 1000 },
  { key: "trialPreviewLimit", label: "عدد نتائج المعاينة التجريبية", min: 0, max: 100 },
  { key: "maxTrialJobsPerDay", label: "أقصى معاينات مجانية على المنصة في اليوم (0 = موقفة)", min: 0, max: 10000 },
  { key: "maxTrialsPerIpPerDay", label: "أقصى معاينات مجانية من نفس الشبكة في اليوم", min: 1, max: 100 },
  { key: "postFilterMaxFactor", label: "أقصى سجلات من المصدر لكل عميل مطلوب لما الفلاتر بتتطبق بعد الجلب", min: 1, max: 10 },
  { key: "minCoverageScore", label: "أقل درجة تغطية مقبولة", min: 0, max: 100 },
  { key: "exportExpiryHours", label: "صلاحية ملف التصدير (ساعات)", min: 1, max: 720 },
  { key: "maxExportsPerUserPerDay", label: "أقصى تصديرات للمستخدم في اليوم", min: 1, max: 500 },
  { key: "cacheFreshnessDays", label: "مدة صلاحية البيانات المخزّنة (أيام)", min: 1, max: 365 },
  { key: "evidenceRetentionDays", label: "مدة الاحتفاظ بالأدلة والمصادر (أيام)", min: 1, max: 3650 },
  { key: "statusMaxAgeDays", label: "حالة النشاط من المصدر تعتبر حالية لمدة (أيام)", min: 1, max: 365 },
  { key: "reviewRecentDays", label: "التقييم يعتبر حديث لو عمره أقل من (أيام)", min: 30, max: 3650 },
  { key: "lowMatchThreshold", label: "أقل مطابقة لمجموعة «ثقة أعلى» (من 100)", min: 0, max: 100 },
  { key: "minMatchScore", label: "أقل مطابقة للتسليم (0 = مفيش استبعاد)", min: 0, max: 100 },
  { key: "minContactabilityScore", label: "أقل قابلية تواصل للتسليم (0 = مفيش استبعاد)", min: 0, max: 100 },
  { key: "reviewMaxChecksPerJob", label: "أقصى أنشطة يتفحص تاريخ تقييمها في البحث الواحد", min: 0, max: 500 },
  { key: "reviewsPerCheck", label: "عدد التقييمات المطلوبة لكل نشاط (الأحدث)", min: 1, max: 10 },
  { key: "reviewRefreshDays", label: "إعادة استخدام فحص التقييمات الناجح لمدة (أيام)", min: 1, max: 365 },
  { key: "reviewFailedRetryHours", label: "إعادة محاولة الفحص الفاشل بعد (ساعات)", min: 1, max: 720 },
  { key: "reviewFreeQuotaPerMonth", label: "حد التقييمات المجانية في الشهر (لما مفيش سعر)", min: 0, max: 100000 },
  { key: "websiteCheckRefreshDays", label: "إعادة استخدام فحص الموقع لمدة (أيام)", min: 1, max: 365 },
]

const SEARCH_GROUPS: Array<{ title: string; description: string; keys: string[] }> = [
  { title: "الرصيد والمعاينة", description: "تسعير النتايج والمعاينة المجانية.", keys: ["creditsPerRecord", "unlockCostCredits", "trialPreviewLimit", "maxTrialJobsPerDay", "maxTrialsPerIpPerDay"] },
  { title: "حدود الاستخدام", description: "حدود لكل مستخدم ولكل بحث.", keys: ["maxRequestedPerJob", "postFilterMaxFactor", "maxActiveJobsPerUser", "maxJobsPerUserPerDay", "maxExportsPerUserPerDay", "exportExpiryHours"] },
  { title: "جودة البيانات والاحتفاظ", description: "التغطية المقبولة ومدة صلاحية البيانات.", keys: ["minCoverageScore", "cacheFreshnessDays", "evidenceRetentionDays"] },
  { title: "التحقق من الأنشطة", description: "قواعد واضحة مش نسب احتمالية. الحدود الدنيا بصفر = محدش بيتشال بسبب درجة؛ الأقل ثقة بيتسلّم في مجموعة لوحده.", keys: ["statusMaxAgeDays", "reviewRecentDays", "lowMatchThreshold", "minMatchScore", "minContactabilityScore"] },
  { title: "فحص تاريخ آخر تقييم (مدفوع)", description: "Outscraper بيحاسب على كل تقييم: أول 500 مجانًا ثم ‎$3‎ لكل 1000. بيتفحص بس للأنشطة اللي حالتها مش واضحة.", keys: ["reviewMaxChecksPerJob", "reviewsPerCheck", "reviewRefreshDays", "reviewFailedRetryHours", "reviewFreeQuotaPerMonth"] },
  { title: "فحص المواقع", description: "طلب آمن للصفحة الرئيسية (بيمنع العناوين الداخلية والتحويلات غير الآمنة).", keys: ["websiteCheckRefreshDays"] },
]

const QUAL_OPTIONS: Array<{ value: SearchConfig["qualificationAnyOf"][number]; label: string }> = [
  { value: "phone", label: "رقم تليفون" },
  { value: "website", label: "موقع إلكتروني" },
  { value: "email", label: "إيميل" },
]

function SearchForm({ initial, builder }: { initial: SearchConfig; builder: Builder<SearchConfig> }) {
  const [ints, setInts] = useState<Record<string, string>>(() => Object.fromEntries(SEARCH_INTS.map((d) => [d.key, String(initial[d.key])])))
  const [qual, setQual] = useState(initial.qualificationAnyOf)
  const [enrichment, setEnrichment] = useState(initial.enrichmentEnabled)
  const [reviewRecency, setReviewRecency] = useState(!!initial.reviewRecencyEnabled)
  const [websiteCheck, setWebsiteCheck] = useState(!!initial.websiteCheckEnabled)
  const [errors, setErrors] = useState<Record<string, string>>({})

  builder.current = () => {
    const errs: Record<string, string> = {}
    const out: Record<string, number> = {}
    for (const d of SEARCH_INTS) {
      const r = validateInt(ints[d.key] ?? "", d)
      if (r.error) errs[d.key] = r.error
      else out[d.key] = r.value as number
    }
    if (qual.length === 0) errs.qual = "اختار شرط واحد على الأقل."
    setErrors(errs)
    if (Object.keys(errs).length) return null
    return { ...initial, ...out, qualificationAnyOf: qual, enrichmentEnabled: enrichment, reviewRecencyEnabled: reviewRecency, websiteCheckEnabled: websiteCheck } as SearchConfig
  }

  const intField = (d: IntFieldDef<string>) => <IntInput key={d.key} def={d} value={ints[d.key] ?? ""} error={errors[d.key]} onChange={(v) => setInts((s) => ({ ...s, [d.key]: v }))} />

  return (
    <>
      {SEARCH_GROUPS.map((g) => (
        <FormSection key={g.title} title={g.title} description={g.description}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{SEARCH_INTS.filter((d) => g.keys.includes(d.key)).map(intField)}</div>
        </FormSection>
      ))}

      <FormSection title="شروط التأهيل" description="رصيد العملاء بيتخصم بس على النتايج المؤهلة.">
        <fieldset className="space-y-2" aria-describedby={errors.qual ? "qual-err" : undefined}>
          <legend className="text-sm font-medium text-foreground">النتيجة تعتبر مؤهلة لو فيها واحد على الأقل من:</legend>
          <div className="flex flex-wrap gap-4">
            {QUAL_OPTIONS.map((q) => (
              <div key={q.value} className="flex min-h-11 items-center gap-2.5">
                <Checkbox
                  id={`qual-${q.value}`}
                  checked={qual.includes(q.value)}
                  aria-invalid={!!errors.qual}
                  onCheckedChange={(c) => setQual((s) => (c === true ? [...new Set([...s, q.value])] : s.filter((x) => x !== q.value)))}
                />
                <Label htmlFor={`qual-${q.value}`} className="text-sm">
                  {q.label}
                </Label>
              </div>
            ))}
          </div>
          {errors.qual ? (
            <p id="qual-err" className="text-xs font-medium text-destructive-ink">
              {errors.qual}
            </p>
          ) : null}
        </fieldset>
      </FormSection>

      <FormSection title="الإثراء (Enrichment)" description="بيانات إضافية من مزوّدين خارجيين.">
        <div className="flex min-h-11 items-center gap-3">
          <Switch id="enrichment" checked={enrichment} onCheckedChange={setEnrichment} />
          <Label htmlFor="enrichment" className="text-sm">
            الإثراء (Enrichment) {enrichment ? "شغال" : "متوقف"}
          </Label>
        </div>
        <Callout tone="warning">تشغيل الإثراء بيزوّد تكلفة كل نتيجة وبيبعت بيانات لمزوّدين خارجيين. اتأكد من التكاليف والحقوق في صفحة مصادر البيانات قبل التشغيل.</Callout>
      </FormSection>

      <FormSection title="أدلة التحقق الإضافية" description="الاتنين متوقفين افتراضيًا. الفحص الفاشل أو المتخطّي مبيشيلش أي عميل.">
        <div className="flex min-h-11 items-center gap-3">
          <Switch id="review-recency" checked={reviewRecency} onCheckedChange={setReviewRecency} />
          <Label htmlFor="review-recency" className="text-sm">
            فحص تاريخ آخر تقييم {reviewRecency ? "شغال" : "متوقف"}
          </Label>
        </div>
        <div className="flex min-h-11 items-center gap-3">
          <Switch id="website-check" checked={websiteCheck} onCheckedChange={setWebsiteCheck} />
          <Label htmlFor="website-check" className="text-sm">
            فحص إن الموقع بيفتح {websiteCheck ? "شغال" : "متوقف"}
          </Label>
        </div>
        <Callout tone="warning">فحص التقييمات بيستخدم حدود الميزانية والسعر المسجّلين لـ Outscraper (سعر «Enrichment call» = سعر التقييم الواحد). من غير سعر بيفضل جوه الحد المجاني بس.</Callout>
      </FormSection>
    </>
  )
}

type PaymobConfig = {
  enabled: boolean
  apiBaseUrl: string
}

/** Card/wallet checkout. Credentials live in env only (PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET, PAYMOB_INTEGRATION_IDS). */
function PaymobForm({ initial, builder }: { initial: PaymobConfig; builder: Builder<PaymobConfig> }) {
  const [enabled, setEnabled] = useState(initial.enabled)
  const [base, setBase] = useState(initial.apiBaseUrl)
  const [error, setError] = useState<string | null>(null)
  builder.current = () => {
    try {
      const u = new URL(base.trim())
      if (u.protocol !== "https:") throw new Error("https")
    } catch {
      setError("لازم رابط https صحيح.")
      return null
    }
    setError(null)
    return { ...initial, enabled, apiBaseUrl: base.trim() }
  }
  return (
    <FormSection title="Paymob (كارت ومحفظة)" description="الدفع بيتأكد بس من إشعار Paymob الموقّع (Webhook) — مش من رجوع العميل للموقع. المفاتيح بتتقري من متغيرات البيئة على السيرفر ومش بتتخزن هنا.">
      <div className="flex min-h-11 items-center gap-3">
        <Switch id="paymob-enabled" checked={enabled} onCheckedChange={setEnabled} />
        <Label htmlFor="paymob-enabled" className="text-sm">
          الدفع بالكارت {enabled ? "شغال" : "متوقف"}
        </Label>
      </div>
      <div className="mt-4 max-w-md">
        <Field label="رابط Paymob" required error={error ?? undefined} hint="مصر: https://accept.paymob.com">
          {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" value={base} onChange={(e) => setBase(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num" />}
        </Field>
      </div>
      <Callout tone="warning">
        ضيف في متغيرات البيئة: PAYMOB_SECRET_KEY و PAYMOB_PUBLIC_KEY و PAYMOB_HMAC_SECRET و PAYMOB_INTEGRATION_IDS، وسجّل رابط الـ Webhook في لوحة Paymob: /api/payments/paymob/webhook. جرّب على Sandbox الأول.
      </Callout>
    </FormSection>
  )
}

export default function AdminSettingsPage() {
  const [tab, setTab] = useState<"support" | "vodafone" | "search" | "paymob">("support")
  return (
    <Page>
      <PageHeader title="الإعدادات" description="كل حفظ بيعمل نسخة جديدة مع سببها، فتقدر ترجع لأي قيمة قديمة." />
        <AdminTabs
          label="أقسام الإعدادات"
          value={tab}
          onChange={setTab}
          options={[
            { value: "support", label: "الدعم والتنبيهات" },
            { value: "vodafone", label: "فودافون كاش" },
            { value: "paymob", label: "الدفع بالكارت" },
            { value: "search", label: "قواعد البحث والرصيد" },
          ]}
        />
      {tab === "support" ? (
        <SupportSettings onOpenVodafone={() => setTab("vodafone")} />
      ) : tab === "vodafone" ? (
        <ConfigEditor<VodafoneCashConfig> configKey="payments.vodafoneCash" title="إعدادات فودافون كاش">
          {({ value, builder }) => <VodafoneForm initial={value} builder={builder} />}
        </ConfigEditor>
      ) : tab === "paymob" ? (
        <ConfigEditor<PaymobConfig> configKey="payments.paymob" title="الدفع بالكارت (Paymob)">
          {({ value, builder }) => <PaymobForm initial={value} builder={builder} />}
        </ConfigEditor>
      ) : (
        <ConfigEditor<SearchConfig> configKey="search" title="قواعد البحث والرصيد" description="الأرقام دي فرضيات تشغيل — راجعها مع التكاليف الفعلية.">
          {({ value, builder }) => <SearchForm initial={value} builder={builder} />}
        </ConfigEditor>
      )}
    </Page>
  )
}
