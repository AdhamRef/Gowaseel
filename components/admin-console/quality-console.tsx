"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { getCategory } from "@/server/taxonomy/categories"
import { getGovernorate } from "@/server/taxonomy/geo"
import useSWR from "swr"
import { toast } from "sonner"
import { ExternalLink, Gauge, Loader2, Shuffle } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Callout, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { DataTable } from "@/components/admin-app/auto-table"
import { ACTIVITY_LABEL, QUALITY_I18N, TIER_LABEL } from "@/content/copy/quality"
import { cn } from "@/lib/utils"
import { EstimateTag, egp, errMsg } from "./shared"

/**
 * Lead quality: campaign overview, manual sampling/judgement, and a report
 * comparing configured thresholds with what reviewers observed. Nothing here
 * changes a threshold; small samples are flagged, and the rules are not
 * described as statistically calibrated.
 */

interface Rate {
  n: number
  hits: number
  rate: number | null
  ci95: [number, number] | null
  smallSample: boolean
}
interface Calibration {
  days: number
  reviewed: { total: number; accepted: number; closed: number }
  judged: {
    falseClosure: Rate
    irrelevant: Rate
    duplicate: Rate
    usableContact: Rate
    acceptedStillOperating: Rate
    byActivity: Record<string, Rate>
    match: { threshold: number; relevantAtOrAbove: Rate; relevantBelow: Rate }
    contactability: { threshold: number; usableAtOrAbove: Rate; usableBelow: Rate }
  }
  pipeline: { campaigns: number; processed: number; duplicateRate: Rate; accepted: number; costEgpEstimate: number; acceptedPer100EgpEstimate: number | null }
  thresholds: Record<string, number>
  minSample: number
}
interface OverviewItem {
  id: string
  status: string
  mode: string
  isDemo: boolean
  createdAt: string
  target: { categoryKey: string | null; keywords: string | null; governorateKey: string | null }
  requested: number
  accepted: number
  duplicates: number
  rejected: number
  sourceRecords: number | null
  lowerConfidence: number
  excluded: number
}
interface SampleItem {
  pool: "ACCEPTED" | "CLOSED"
  sampleKey: string
  searchResultId: string | null
  searchJobId: string | null
  businessId: string
  name: string
  category: string | null
  area: string
  phones: string[]
  website: string | null
  mapsUrl: string | null
  provider: { operatingStatus: string; operatingStatusAt: string | null; rating: number | null; reviewCount: number | null }
  checks: { latestReviewAt: string | null; reviewCheckStatus: string | null }
  lastFetchedAt: string
  predicted: { activityConfidence: string | null; matchScore: number | null; contactabilityScore: number | null; qualityTier: string | null }
  reasons: { activity: string[]; match: string[]; contactability: string[] }
}

const T = QUALITY_I18N.ar

function RateCell({ r, label }: { r: Rate; label?: ReactNode }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {label}
      <span className="font-semibold num">{r.rate === null ? "—" : `${formatNumber(Math.round(r.rate * 1000) / 10)}%`}</span>
      <span className="text-xs text-muted-foreground num">
        {r.n ? `من ${formatNumber(r.n)} مراجعة` : "لسه من غير مراجعة"}
        {r.ci95 ? ` · المدى ${formatNumber(Math.round(r.ci95[0] * 100))}–${formatNumber(Math.round(r.ci95[1] * 100))}%` : ""}
      </span>
      {r.n > 0 && r.smallSample ? <StatusPill label="عينة صغيرة" tone="warning" /> : null}
    </span>
  )
}

function Choice<T extends string>({ name, value, onChange, options }: { name: string; value: T | null; onChange: (v: T) => void; options: { v: T; label: string }[] }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn("h-11 rounded-full border px-4 text-sm md:h-9 md:px-3.5 font-semibold", value === o.v ? "border-primary bg-accent text-primary" : "border-border-strong bg-card hover:bg-canvas")}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ReviewCard({ item, onDone }: { item: SampleItem; onDone: () => void }) {
  const [operating, setOperating] = useState<"operating" | "closed" | "unknown" | null>(null)
  const [relevant, setRelevant] = useState<"yes" | "no" | "skip">("skip")
  const [duplicate, setDuplicate] = useState<"yes" | "no" | "skip">("skip")
  const [contact, setContact] = useState<"usable" | "unusable" | "not_checked">("not_checked")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const yn = (v: "yes" | "no" | "skip") => (v === "skip" ? null : v === "yes")
  const valid = !!operating && reason.trim().length >= 3
  const act = item.predicted.activityConfidence ? ACTIVITY_LABEL[item.predicted.activityConfidence] : null

  async function save() {
    if (!valid) return
    setBusy(true)
    try {
      await api("/api/admin/quality/reviews", {
        body: { pool: item.pool, businessId: item.businessId, searchResultId: item.searchResultId, operating, relevant: item.pool === "ACCEPTED" ? yn(relevant) : null, duplicate: yn(duplicate), contact, reason: reason.trim() },
      })
      toast.success("اتسجّل التقييم")
      onDone()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{item.name}</p>
          <p className="text-xs text-muted-foreground">{[item.category, item.area].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {act ? <StatusPill label={act.label} tone={act.tone} dot /> : null}
          {item.predicted.qualityTier === "PRIMARY" || item.predicted.qualityTier === "LOWER_CONFIDENCE" ? <StatusPill label={TIER_LABEL[item.predicted.qualityTier]} tone="neutral" /> : null}
        </div>
      </div>
      <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
        <div className="rounded-md bg-muted p-2.5">
          <p className="font-semibold">من المصدر</p>
          <p>{T.operatingStatus[item.provider.operatingStatus as keyof typeof T.operatingStatus] ?? item.provider.operatingStatus}</p>
          <p>
            تقييم {item.provider.rating ?? "—"} · {item.provider.reviewCount ?? "—"} تقييم · آخر جلب {formatDate(item.lastFetchedAt)}
          </p>
          {item.checks.latestReviewAt ? <p>آخر تقييم اتجاب: {formatDate(item.checks.latestReviewAt)}</p> : null}
        </div>
        <div className="rounded-md bg-muted p-2.5">
          <p className="font-semibold">للفحص اليدوي</p>
          {item.mapsUrl ? (
            <a href={item.mapsUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-primary hover:underline">
              افتح على خرائط جوجل <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          ) : null}
          {item.phones.length ? (
            <p dir="ltr" className="text-start num">
              {item.phones.join(" · ")}
            </p>
          ) : null}
          {item.website ? (
            <p dir="ltr" className="truncate text-start">
              {item.website}
            </p>
          ) : null}
          <p className="mt-1 text-muted-foreground">
            مطابقة {item.predicted.matchScore ?? "—"} · تواصل {item.predicted.contactabilityScore ?? "—"}
          </p>
        </div>
      </div>
      <div className="mt-3 space-y-2.5">
        <div>
          <p className="mb-1 text-xs font-semibold">النشاط شغال فعلًا؟</p>
          <Choice name="النشاط شغال فعلًا؟" value={operating} onChange={setOperating} options={[{ v: "operating", label: "شغال" }, { v: "closed", label: "مقفول" }, { v: "unknown", label: "مش عارف" }]} />
        </div>
        {item.pool === "ACCEPTED" ? (
          <div>
            <p className="mb-1 text-xs font-semibold">مناسب للاستهداف؟</p>
            <Choice name="مناسب للاستهداف؟" value={relevant} onChange={setRelevant} options={[{ v: "yes", label: "أيوه" }, { v: "no", label: "لأ" }, { v: "skip", label: "ما اتقيّمش" }]} />
          </div>
        ) : null}
        <div>
          <p className="mb-1 text-xs font-semibold">مكرر؟</p>
          <Choice name="مكرر؟" value={duplicate} onChange={setDuplicate} options={[{ v: "yes", label: "أيوه" }, { v: "no", label: "لأ" }, { v: "skip", label: "ما اتقيّمش" }]} />
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold">وسيلة التواصل</p>
          <Choice name="وسيلة التواصل" value={contact} onChange={setContact} options={[{ v: "usable", label: "شغالة" }, { v: "unusable", label: "مش شغالة" }, { v: "not_checked", label: "ما اتجربتش" }]} />
        </div>
        <label className="block text-xs font-semibold" htmlFor={`reason-${item.sampleKey}`}>
          السبب (إجباري)
        </label>
        <Textarea id={`reason-${item.sampleKey}`} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلًا: كلمتهم ورد صاحب المحل — شغال" />
        <Button size="sm" disabled={!valid || busy} onClick={() => void save()}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} سجّل التقييم
        </Button>
      </div>
    </li>
  )
}

function SampleWorkflow({ onRecorded }: { onRecorded: () => void }) {
  const [pool, setPool] = useState<"ACCEPTED" | "CLOSED">("ACCEPTED")
  const [items, setItems] = useState<SampleItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function draw() {
    setLoading(true)
    setError(null)
    try {
      const res = await api<{ items: SampleItem[] }>(`/api/admin/quality/sample?pool=${pool}&size=10`, { method: "GET" })
      setItems(res.items)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Panel title="عيّنة للمراجعة اليدوية" description="عيّنة عشوائية من اللي ما اتراجعش. كل تقييم بيتسجّل مع سببه ومع توقعنا وقتها (من السيرفر).">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Choice name="نوع العيّنة" value={pool} onChange={(v) => { setPool(v); setItems(null) }} options={[{ v: "ACCEPTED", label: "عملاء اتسلّموا" }, { v: "CLOSED", label: "اتشالت كمقفولة" }]} />
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void draw()}>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : <Shuffle aria-hidden />} اسحب عيّنة
        </Button>
      </div>
      {error ? <ErrorState message={error} onRetry={() => void draw()} /> : null}
      {items && !items.length ? <EmptyState icon={<Gauge />} title="مفيش حاجة تتراجع في النوع ده" /> : null}
      {items?.length ? (
        <ul className="space-y-3">
          {items.map((it) => (
            <ReviewCard
              key={it.sampleKey}
              item={it}
              onDone={() => {
                setItems((xs) => xs?.filter((x) => x.sampleKey !== it.sampleKey) ?? null)
                onRecorded()
              }}
            />
          ))}
        </ul>
      ) : null}
    </Panel>
  )
}

export function QualityConsole() {
  const overview = useSWR<{ items: OverviewItem[] }>("/api/admin/quality?limit=30", fetcher)
  const calib = useSWR<{ report: Calibration }>("/api/admin/quality/calibration?days=90", fetcher)
  const c = calib.data?.report

  return (
    <Page>
      <PageHeader title="مراجعة الجودة" description="اسحب شوية عملاء اتسلّموا، راجعهم بنفسك، وشوف توقعاتنا كانت صح قد إيه." />

      <Callout tone="info" title="الأرقام دي للمتابعة بس">
        الدرجات قواعد واضحة. الأرقام تحت ملاحظات من مراجعات يدوية — مش بتغيّر الحدود أوتوماتيك، وأي نسبة على أقل من {formatNumber(c?.minSample ?? 30)} مراجعة متعلّمة «عينة صغيرة». غيّر الحدود من الإعدادات بس لما العينة تبقى كفاية وممثّلة.
      </Callout>

      <SampleWorkflow onRecorded={() => void calib.mutate()} />

      <Panel title="توقعاتنا مقابل مراجعتك" description={c ? `آخر ${formatNumber(c.days)} يوم · ${formatNumber(c.reviewed.total)} مراجعة (${formatNumber(c.reviewed.accepted)} متسلّمة، ${formatNumber(c.reviewed.closed)} مقفولة)` : undefined}>
        {calib.isLoading ? (
          <LoadingRows rows={6} />
        ) : calib.error || !c ? (
          <ErrorState message={calib.error ? errMsg(calib.error) : "مفيش بيانات"} onRetry={() => void calib.mutate()} />
        ) : c.reviewed.total === 0 ? (
          <EmptyState icon={<Gauge />} title="لسه مفيش مراجعات" description="اسحب عيّنة من فوق وراجع كام عميل، والنتايج هتظهر هنا." />
        ) : (
          <div className="space-y-4 text-sm">
            <dl className="grid gap-5 sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">إغلاق غلط (اتشالت كمقفولة وهي شغالة)</dt><dd><RateCell r={c.judged.falseClosure} /></dd></div>
              <div><dt className="text-xs text-muted-foreground">متسلّمة ومش مناسبة</dt><dd><RateCell r={c.judged.irrelevant} /></dd></div>
              <div><dt className="text-xs text-muted-foreground">متسلّمة ومكررة (مراجعة)</dt><dd><RateCell r={c.judged.duplicate} /></dd></div>
              <div><dt className="text-xs text-muted-foreground">وسيلة تواصل شغالة</dt><dd><RateCell r={c.judged.usableContact} /></dd></div>
              <div><dt className="text-xs text-muted-foreground">نسبة التكرار في المسار</dt><dd><RateCell r={c.pipeline.duplicateRate} /></dd></div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">عملاء مقبولين لكل 100 ج.م <EstimateTag /></dt>
                <dd className="font-semibold num">{c.pipeline.acceptedPer100EgpEstimate ?? "—"} <span className="text-xs font-normal text-muted-foreground">({formatNumber(c.pipeline.accepted)} عميل · {egp(c.pipeline.costEgpEstimate)})</span></dd>
              </div>
            </dl>
            <div className="-mx-5 border-t border-border px-5 pt-5 sm:-mx-6 sm:px-6 sm:pt-6">
            <DataTable caption="النشاط الملاحظ حسب مستوى الأدلة" head={["مستوى الأدلة (توقعنا)", "اتلاقى شغال فعلًا"]}>
              {Object.entries(c.judged.byActivity).map(([k, r]) => (
                <tr key={k}>
                  <td>{ACTIVITY_LABEL[k]?.label ?? k}</td>
                  <td><RateCell r={r} /></td>
                </tr>
              ))}
            </DataTable>
            </div>
            <div className="-mx-5 border-t border-border px-5 pt-5 sm:-mx-6 sm:px-6 sm:pt-6">
            <DataTable caption="الحدود مقابل الملاحظ" head={["الحد", "القيمة", "فوق الحد", "تحت الحد"]}>
              <tr>
                <td>أقل مطابقة لمجموعة «ثقة أعلى» (مناسب للاستهداف)</td>
                <td className="num">{c.judged.match.threshold}</td>
                <td><RateCell r={c.judged.match.relevantAtOrAbove} /></td>
                <td><RateCell r={c.judged.match.relevantBelow} /></td>
              </tr>
              <tr>
                <td>أقل قابلية تواصل (وسيلة شغالة)</td>
                <td className="num">{c.judged.contactability.threshold}</td>
                <td><RateCell r={c.judged.contactability.usableAtOrAbove} /></td>
                <td><RateCell r={c.judged.contactability.usableBelow} /></td>
              </tr>
            </DataTable>
            </div>
            <p className="text-xs text-muted-foreground">
              باقي الحدود: حالة المصدر حالية لمدة {c.thresholds.statusMaxAgeDays} يوم · التقييم حديث لو أقل من {c.thresholds.reviewRecentDays} يوم · أقل مطابقة للتسليم {c.thresholds.minMatchScore}.
            </p>
          </div>
        )}
      </Panel>

      <Panel title="آخر الحملات" padded={!!overview.data?.items.length}>
        {overview.isLoading ? (
          <LoadingRows rows={5} />
        ) : overview.error ? (
          <ErrorState message={errMsg(overview.error)} onRetry={() => void overview.mutate()} />
        ) : !overview.data?.items.length ? (
          <EmptyState icon={<Gauge />} title="مفيش حملات خلصت لسه" />
        ) : (
          <DataTable className="[&_table]:min-w-[46rem]" caption="آخر الحملات" head={["الحملة", "الوقت", "من المصدر", "اتسلّم / مطلوب", "ثقة أقل", "اتشال", "مكرر"]}>
            {overview.data.items.map((j) => (
              <tr key={j.id}>
                <td>
                  <Link href={`/admin/jobs/${j.id}`} className="inline-flex min-h-11 items-center text-primary hover:underline md:min-h-0">
                    {[getCategory(j.target.categoryKey)?.ar ?? j.target.keywords, getGovernorate(j.target.governorateKey ?? undefined)?.ar].filter(Boolean).join(" · ") || "حملة"}
                  </Link>
                  {j.isDemo ? <StatusPill label="تجريبي" tone="warning" /> : null}
                </td>
                <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(j.createdAt)}</td>
                <td className="num">{j.sourceRecords ?? "—"}</td>
                <td className="num">{formatNumber(j.accepted)} / {formatNumber(j.requested)}</td>
                <td className="num">{formatNumber(j.lowerConfidence)}</td>
                <td className="num">{formatNumber(j.excluded)}</td>
                <td className="num">{formatNumber(j.duplicates)}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </Panel>
    </Page>
  )
}
