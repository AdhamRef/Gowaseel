"use client"

import { useState, type ChangeEvent, type FormEvent } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { getCategory } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Building2, Database, FlaskConical, GitMerge, ShieldCheck } from "lucide-react"
import { EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { StageStrip } from "@/components/admin-app/admin-stage"
import { DataTable } from "@/components/admin-app/auto-table"
import { Field, NativeSelect, Note, PERMITTED_USES, Pill, USE_LABELS, errMsg, num, useRiskConfirm } from "./shared"

interface Biz {
  id: string
  displayName: string
  address: string | null
  phones: string[]
  domain: string | null
  categoryKey: string | null
  districtKey: string | null
  primarySource: string
}
interface Candidate {
  id: string
  score: number
  signals: unknown
  createdAt: string
  searchJobId: string | null
  existing?: Biz
  incoming?: Biz
}
interface DataResponse {
  candidates: Candidate[]
  businessCounts: { source: string; isDemo: boolean; count: number }[]
}
interface ImportResult {
  batchId: string
  rows: number
  created: number
  matched: number
  rejected: number
  suppressed: number
  noGeo: number
}

export function DataConsole() {
  const { data, error, isLoading, mutate } = useSWR<DataResponse>("/api/admin/data", fetcher, { revalidateOnFocus: false })
  return (
    <Page>
      <PageHeader title="المكرر والاستيراد" description="نشاطين شبه بعض؟ قرّر هما واحد ولا اتنين. ومن هنا كمان تستورد بيانات عندك حق تستخدمها." />
      {error ? (
        <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
      ) : isLoading || !data ? (
        <LoadingRows rows={5} />
      ) : (
        <>
        <StageStrip
          items={[
            { label: "إجمالي الأنشطة", value: formatNumber(data.businessCounts.reduce((s, c) => s + c.count, 0)), hue: "plum", icon: <Database /> },
            { label: "أنشطة حقيقية", value: formatNumber(data.businessCounts.filter((c) => !c.isDemo).reduce((s, c) => s + c.count, 0)), hue: "emerald", icon: <Building2 /> },
            { label: "أنشطة تجريبية (وهمية)", value: formatNumber(data.businessCounts.filter((c) => c.isDemo).reduce((s, c) => s + c.count, 0)), hue: "amber", icon: <FlaskConical /> },
            { label: "حالات دمج معلّقة", value: formatNumber(data.candidates.length), hue: data.candidates.length ? "coral" : "slate", icon: <GitMerge /> },
          ]}
        />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <MergeReview candidates={data.candidates} onDone={() => mutate()} />
          <SourceCounts counts={data.businessCounts} />
        </div>
        </>
      )}
      <LicensedImport onDone={() => mutate()} />
    </Page>
  )
}

function BizCard({ title, b }: { title: string; b?: Biz }) {
  return (
    <div className="flex-1 rounded-lg border border-border bg-muted p-3 text-sm">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{title}</p>
      {!b ? (
        <p className="text-muted-foreground">السجل مش موجود (ممكن اتمسح).</p>
      ) : (
        <dl className="space-y-0.5 text-foreground">
          <dt className="sr-only">الاسم</dt>
          <dd className="font-semibold">{b.displayName}</dd>
          <dd>التصنيف: {getCategory(b.categoryKey)?.ar ?? b.categoryKey ?? "—"}</dd>
          <dd>الحي: {b.districtKey ?? "—"}</dd>
          <dd>العنوان: {b.address ?? "—"}</dd>
          <dd dir="ltr" className="num text-end">
            {b.phones.length ? b.phones.join(", ") : "—"}
          </dd>
          <dd dir="ltr" className="num text-end">
            {b.domain ?? "—"}
          </dd>
          <dd dir="ltr" className="text-end num text-xs text-muted-foreground">
            {b.primarySource} · {b.id.slice(-8)}
          </dd>
        </dl>
      )}
    </div>
  )
}

/** Identity signals (server/discovery/identity.ts) in plain words. */
const SIGNAL_LABELS: Record<string, string> = {
  nameSim: "تشابه الاسم",
  name: "تشابه الاسم",
  sharedPhone: "نفس التليفون",
  phone: "نفس التليفون",
  sameDomain: "نفس الموقع",
  sameCategory: "نفس النوع",
  distance: "المسافة بالمتر",
  sameDistrict: "نفس الحي",
  differentDistrict: "حي مختلف",
  differentCity: "مدينة مختلفة",
  distinctBranch: "فرع مختلف",
}

function SignalsView({ signals }: { signals: unknown }) {
  if (!signals || typeof signals !== "object") return <span className="text-xs text-muted-foreground">مفيش إشارات</span>
  const entries = Array.isArray(signals) ? signals.map((v, i) => [String(i), v] as const) : Object.entries(signals as Record<string, unknown>)
  return (
    <div className="flex flex-wrap gap-1">
      {entries.map(([k, v]) => (
        <Pill key={k}>
          {Array.isArray(signals) ? String(v) : `${SIGNAL_LABELS[k] ?? k}: ${typeof v === "number" ? num(v, 2) : typeof v === "boolean" ? (v ? "أيوه" : "لا") : JSON.stringify(v)}`}
        </Pill>
      ))}
    </div>
  )
}

function MergeReview({ candidates, onDone }: { candidates: Candidate[]; onDone: () => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const { ask, dialog } = useRiskConfirm()
  const decide = async (c: Candidate, decision: "MERGED" | "KEPT_DISTINCT") => {
    if (decision === "MERGED") {
      const ok = await ask({
        title: "تأكيد الدمج",
        description: "السجل الجديد هيتدمج في الموجود (النتائج والمعرّفات والأدلة هتتنقل). الدمج مش بيترجع بسهولة. اتأكد إنهم نفس النشاط ونفس الفرع.",
        risks: [],
        danger: true,
        confirmLabel: "ادمج",
      })
      if (!ok) return
    }
    setBusy(c.id)
    try {
      await api("/api/admin/data", { method: "POST", body: { action: "MERGE_DECISION", candidateId: c.id, decision } })
      toast.success(decision === "MERGED" ? "اتدمجوا" : "اتسابوا منفصلين")
      onDone()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy(null)
    }
  }
  return (
    <Panel
      title="حالات دمج محتاجة مراجعة"
      description="تطابقات ملتبسة بين سجل موجود وسجل جديد."
      actions={candidates.length ? <StatusPill label={`${candidates.length} معلّقة`} tone="warning" /> : null}
      padded={false}
      className={candidates.length ? "" : undefined}
    >
      {dialog}
      <div className="border-b border-border px-5 py-3">
        <Note>الفروع المختلفة لنفس السلسلة لازم تفضل منفصلة. ادمج بس لو هو نفس المكان بالظبط.</Note>
      </div>
      {candidates.length === 0 ? (
        <EmptyState icon={<ShieldCheck />} title="مفيش حالات معلقة" description="كل التطابقات الملتبسة اتراجعت." />
      ) : (
        <ul className="divide-y divide-border">
          {candidates.map((c) => (
            <li key={c.id} className="p-5 sm:p-6">
              <div className="mb-2.5 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold num text-foreground">درجة التطابق: {num(c.score, 2)}</span>
                <span className="text-xs text-muted-foreground">{formatDate(c.createdAt)}</span>
                <SignalsView signals={c.signals} />
              </div>
              <div className="flex flex-col gap-3 md:flex-row">
                <BizCard title="الموجود" b={c.existing} />
                <BizCard title="الجديد" b={c.incoming} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => decide(c, "KEPT_DISTINCT")}>
                  سيبهم منفصلين
                </Button>
                <Button size="sm" disabled={busy === c.id} onClick={() => decide(c, "MERGED")}>
                  دمج
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function SourceCounts({ counts }: { counts: DataResponse["businessCounts"] }) {
  const sorted = [...counts].sort((a, b) => b.count - a.count)
  return (
    <Panel title="عدد الأنشطة حسب المصدر">
      {sorted.length === 0 ? (
        <EmptyState icon={<Building2 />} title="مفيش أنشطة متسجلة" />
      ) : (
        <DataTable className="[&_table]:min-w-0" caption="عدد الأنشطة حسب المصدر" head={["المصدر", "النوع", <span key="n" className="block text-end">العدد</span>]}>
          {sorted.map((c) => (
            <tr key={`${c.source}-${c.isDemo}`}>
              <td className="num text-xs">
                <span dir="ltr">{c.source}</span>
              </td>
              <td>{c.isDemo ? <Pill tone="warning">تجريبي (وهمي)</Pill> : <Pill>حقيقي</Pill>}</td>
              <td className="text-end font-medium num">{formatNumber(c.count)}</td>
            </tr>
          ))}
        </DataTable>
      )}
    </Panel>
  )
}

const HEADERS: [string, string][] = [
  ["name", "الاسم، اسم النشاط (مطلوب)"],
  ["category", "التصنيف، النشاط"],
  ["governorate", "المحافظة"],
  ["city", "المدينة"],
  ["district", "الحي، المنطقة"],
  ["address", "العنوان"],
  ["phone", "التليفون، الموبايل، رقم التليفون"],
  ["website", "الموقع"],
  ["email", "الإيميل، البريد"],
  ["id", "external_id، الكود"],
]

function LicensedImport({ onDone }: { onDone: () => void }) {
  const [csv, setCsv] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [license, setLicense] = useState("")
  const [uses, setUses] = useState<string[]>(["DISPLAY"])
  const [retention, setRetention] = useState("365")
  const [gov, setGov] = useState("")
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const { ask, dialog } = useRiskConfirm()

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5_000_000) {
      toast.error("الملف أكبر من 5 ميجا")
      e.target.value = ""
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setCsv(typeof reader.result === "string" ? reader.result : "")
      setFileName(file.name)
    }
    reader.onerror = () => toast.error("مقدرناش نقرا الملف")
    reader.readAsText(file, "utf-8")
  }

  const rowCount = csv ? csv.split(/\r?\n/).filter((l) => l.trim()).length - 1 : 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const retentionDays = Number(retention)
    if (!csv.trim()) return toast.error("ارفع ملف CSV أو الصق البيانات")
    if (license.trim().length < 10) return toast.error("اكتب مصدر البيانات وحقك القانوني (10 حروف على الأقل)")
    if (!uses.length) return toast.error("اختار استخدام واحد على الأقل")
    if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) return toast.error("مدة الاحتفاظ من 1 لـ 3650 يوم")
    const ok = await ask({
      title: "تأكيد استيراد بيانات مرخصة",
      description: `هيتم استيراد حوالي ${formatNumber(Math.max(0, rowCount))} صف بالاستخدامات: ${uses.map((u) => USE_LABELS[u]).join("، ")}. الإقرار بالترخيص هيتسجل في سجل التغييرات. اكتب ملاحظة للتأكيد.`,
      risks: uses.some((u) => u === "EXPORT" || u === "REUSE") ? ["WIDEN_DATA_RIGHTS"] : [],
      confirmLabel: "استورد",
    })
    if (!ok) return
    setBusy(true)
    setResult(null)
    try {
      const r = await api<ImportResult>("/api/admin/data", {
        method: "POST",
        body: { action: "IMPORT_LICENSED", data: { csv, licenseDeclaration: license.trim(), permittedUses: uses, retentionDays, ...(gov ? { defaultGovernorateKey: gov } : {}) } },
      })
      setResult(r)
      toast.success("الاستيراد خلص")
      onDone()
    } catch (e2) {
      toast.error(errMsg(e2))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="استيراد بيانات مرخصة / مملوكة" description="لبيانات انت مالكها أو عندك ترخيص صريح بيها. الاستخدامات المسموحة بتتسجل لكل حقل وبتتحكم في إعادة الاستخدام والتصدير.">
      {dialog}
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="imp-file" label="ملف CSV" hint={fileName ? `اتقرا: ${fileName} (${formatNumber(Math.max(0, rowCount))} صف)` : undefined}>
              <Input id="imp-file" type="file" accept=".csv,text/csv" onChange={onFile} />
            </Field>
            <Field id="imp-gov" label="محافظة افتراضية (اختياري)">
              <NativeSelect id="imp-gov" value={gov} onChange={setGov}>
                <option value="">من غير</option>
                {GOVERNORATES.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.ar}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field id="imp-paste" label="أو الصق محتوى الـ CSV">
            <Textarea
              id="imp-paste"
              dir="ltr"
              rows={6}
              className="num text-xs"
              value={csv}
              onChange={(e) => {
                setCsv(e.target.value)
                setFileName(null)
              }}
              placeholder={"name,category,governorate,phone\nمطعم مثال,مطاعم,القاهرة,01000000000"}
            />
          </Field>
          <Field id="imp-license" label="مصدر البيانات وحقك القانوني في استخدامها (إجباري)" hint="مثلًا: بيانات عملاء شركتنا بموافقتهم / ترخيص من مورد X رقم العقد ... بتاريخ ...">
            <Textarea id="imp-license" rows={3} maxLength={1000} required value={license} onChange={(e) => setLicense(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-start">
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-foreground">الاستخدامات المسموحة</legend>
              <div className="flex flex-wrap gap-4">
                {PERMITTED_USES.map((u) => (
                  <label key={u} className="flex min-h-11 items-center gap-2 text-sm">
                    <Checkbox checked={uses.includes(u)} onCheckedChange={(c) => setUses((x) => (c === true ? [...new Set([...x, u])] : x.filter((y) => y !== u)))} />
                    {USE_LABELS[u]}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field id="imp-ret" label="مدة الاحتفاظ (يوم)">
              <Input id="imp-ret" type="number" min={1} max={3650} className="num" value={retention} onChange={(e) => setRetention(e.target.value)} />
            </Field>
          </div>
          <div className="border-t border-border pt-4">
            <Button type="submit" disabled={busy}>
              {busy ? "بيستورد… (ممكن ياخد وقت)" : "استورد"}
            </Button>
          </div>
        </div>

        <aside className="rounded-md border border-border bg-muted p-3 text-sm">
          <p className="mb-2 font-medium text-foreground">أعمدة الـ CSV المتوقعة (الصف الأول عناوين):</p>
          <ul className="grid gap-1.5">
            {HEADERS.map(([en, ar]) => (
              <li key={en}>
                <code dir="ltr" className="rounded-md border border-border bg-card px-1.5 num text-xs">
                  {en}
                </code>{" "}
                <span className="text-xs text-muted-foreground">أو: {ar}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">أكتر من تليفون أو إيميل يتفصلوا بـ | أو ;. حد أقصى 20,000 صف و5 ميجا. الصفوف من غير محافظة معروفة بتتخطى إلا لو اخترت محافظة افتراضية. الأرقام في قائمة الاستبعاد بتتخطى.</p>
        </aside>
      </form>

      {result ? (
        <div className="mt-4 rounded-md border border-success/25 bg-success-soft p-3 text-sm text-success-ink" role="status">
          <p className="mb-2 flex flex-wrap items-center gap-2 font-semibold">
            نتيجة الاستيراد{" "}
            <span dir="ltr" className="num text-xs font-normal opacity-70">
              {result.batchId}
            </span>
          </p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-6 [&_dd]:num [&_dt]:opacity-75">
            <dt>صفوف</dt>
            <dd>{formatNumber(result.rows)}</dd>
            <dt>جديد</dt>
            <dd className="font-semibold">{formatNumber(result.created)}</dd>
            <dt>متطابق مع موجود</dt>
            <dd>{formatNumber(result.matched)}</dd>
            <dt>مرفوض</dt>
            <dd>{formatNumber(result.rejected)}</dd>
            <dt>مستبعد</dt>
            <dd>{formatNumber(result.suppressed)}</dd>
            <dt>من غير محافظة</dt>
            <dd>{formatNumber(result.noGeo)}</dd>
          </dl>
        </div>
      ) : null}
    </Panel>
  )
}
