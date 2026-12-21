"use client"

import { useMemo, useState, type FormEvent } from "react"
import { EXPERIMENTS, EXPERIMENT_LABELS, type ExperimentKey } from "@/lib/experiments"
import useSWR from "swr"
import { toast } from "sonner"
import { Banknote, Filter, Repeat, Target, Trash2, TrendingUp, Users } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber } from "@/lib/client/format"
import { Callout, DataTable, ErrorState, KpiStrip, LoadingRows, Page, PageHeader, Panel, ProgressBar } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { errorMessage } from "@/components/admin-app/shared"
import type { FunnelReport } from "@/server/analytics/report"

const STEP_AR: Record<string, string> = {
  landing_page_view: "فتح صفحة هبوط",
  primary_cta_click: "ضغط على الزرار الأساسي",
  onboarding_started: "بدأ يجهّز حملة",
  onboarding_step_completed: "خلّص خطوة في التجهيز",
  campaign_configured: "جهّز الحملة",
  preview_viewed: "شاف المعاينة",
  registration_completed: "عمل حساب",
  package_viewed: "شاف الباقات",
  package_selected: "اختار باقة",
  payment_started: "بدأ الدفع (طلب)",
  payment_proof_submitted: "رفع إثبات تحويل",
  payment_approved: "دفع واتوافق عليه",
  first_campaign_completed: "أول حملة مدفوعة نجحت",
  first_export_completed: "أول تصدير",
  repeat_purchase_completed: "اشترى تاني",
  faq_opened: "فتح سؤال في صفحة الهبوط",
}
const KPI_AR: Record<string, string> = {
  landingToOnboarding: "صفحة هبوط ← بدأ يجهّز حملة",
  onboardingToConfigured: "بدأ التجهيز ← جهّز الحملة",
  previewToRegistration: "المعاينة ← حساب جديد",
  registrationToPayment: "حساب ← بدأ الدفع",
  paymentToApproved: "بدأ الدفع ← دفع اتوافق عليه",
  approvedToFirstCampaign: "دفع اتوافق عليه ← أول حملة ناجحة",
}

const pct = (r: number | null | undefined) => (r === null || r === undefined ? "—" : `${formatNumber(Math.round(r * 1000) / 10)}%`)
const isoDay = (d: Date) => d.toISOString().slice(0, 10)

/**
 * Funnel report (spec §15): step counts in people, conversion and drop-off,
 * KPI ratios, revenue from APPROVED payments only, cost per approved customer
 * from manually entered ad spend, and breakdowns by source and A/B arm.
 */
export default function FunnelPage() {
  const today = useMemo(() => new Date(), [])
  const [from, setFrom] = useState(isoDay(new Date(today.getTime() - 29 * 86400_000)))
  const [to, setTo] = useState(isoDay(today))
  const [source, setSource] = useState("")
  const [exp, setExp] = useState("")
  const qs = new URLSearchParams({ from, to, ...(source ? { source } : {}), ...(exp ? { exp } : {}) }).toString()
  const report = useSWR<FunnelReport>(`/api/admin/funnel?${qs}`, fetcher, { keepPreviousData: true })
  const r = report.data
  const firstActors = r?.steps[0]?.actors ?? 0

  return (
    <Page className="space-y-6">
      <PageHeader
        icon={<Filter />}
        hue="violet"
        title="القمع والتحويل"
        description="أحداث الموقع والحساب والدفع بالترتيب. الأعداد بالأشخاص (زائر أو مستخدم)، والإيراد من المدفوعات اللي اتوافق عليها بس — رفع الإثبات مش شراء."
      />

      <Panel title="الفلاتر" padded>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="f-from">من</Label>
            <Input id="f-from" type="date" dir="ltr" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-to">لحد</Label>
            <Input id="f-to" type="date" dir="ltr" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-source">المصدر (utm_source)</Label>
            <select id="f-source" value={source} onChange={(e) => setSource(e.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground transition-colors hover:border-[#3A4E80] focus-visible:border-focus/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
              <option value="">كل المصادر</option>
              {(r?.sources ?? []).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-exp">تجربة A/B</Label>
            <select id="f-exp" value={exp} onChange={(e) => setExp(e.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground transition-colors hover:border-[#3A4E80] focus-visible:border-focus/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40">
              <option value="">كل الزوار</option>
              {(Object.keys(EXPERIMENTS) as ExperimentKey[]).flatMap((k) => EXPERIMENTS[k].map((v) => `${k}:${v}`)).map((x) => (
                <option key={x} value={x}>
                  {EXPERIMENT_LABELS[x.split(":")[0] as ExperimentKey]} — {x.split(":")[1]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Panel>

      {report.error ? (
        <ErrorState message={errorMessage(report.error)} onRetry={() => report.mutate()} />
      ) : !r ? (
        <LoadingRows rows={6} />
      ) : (
        <>
          {r.truncated ? <Callout tone="warning">الفترة فيها أحداث كتير — النتيجة مبنية على أول 250 ألف حدث. ضيّق الفترة.</Callout> : null}
          <KpiStrip
            items={[
              { label: "إيراد مدفوعات متوافق عليها", value: formatEgp(r.money.revenueMinor), hue: "emerald", icon: <Banknote /> },
              { label: "عملاء دفعوا (متوافق عليه)", value: formatNumber(r.money.approvedCustomers), hue: "blue", icon: <Users />, hint: r.money.revenuePerCustomerMinor !== null ? `${formatEgp(r.money.revenuePerCustomerMinor)} لكل عميل` : "—" },
              { label: "تكلفة العميل الدافع", value: r.money.costPerApprovedCustomerMinor !== null ? formatEgp(r.money.costPerApprovedCustomerMinor) : "—", hue: "amber", icon: <Target />, hint: `صرف إعلانات ${formatEgp(r.money.adSpendMinor)}` },
              { label: "نسبة الشراء تاني", value: pct(r.money.repeatRate), hue: "violet", icon: <Repeat />, hint: `${formatNumber(r.money.repeatCustomers)} عميل` },
            ]}
          />

          <Panel title="خطوات القمع" description="كل خطوة بعدد الأشخاص، والنسبة من الخطوة اللي قبلها، واللي وقفوا عندها." padded>
            <ol className="space-y-3">
              {r.steps.map((s) => (
                <li key={s.name} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[14rem_minmax(0,1fr)_14rem]">
                  <span className="text-sm font-semibold text-foreground">{STEP_AR[s.name] ?? s.name}</span>
                  <ProgressBar value={s.actors} max={Math.max(1, firstActors)} label={STEP_AR[s.name]} tone={s.name === "payment_approved" ? "emerald" : "brand"} />
                  <span className="text-xs tabular-nums text-muted-foreground">
                    <strong className="text-foreground">{formatNumber(s.actors)}</strong> شخص · {formatNumber(s.events)} حدث
                    {s.fromPrevious !== null ? ` · ${pct(s.fromPrevious)} من اللي قبلها` : ""}
                    {s.dropOff ? ` · وقف ${formatNumber(s.dropOff)}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel title="مؤشرات التحويل الأساسية">
              <DataTable caption="مؤشرات التحويل" head={["المؤشر", "من", "لـ", "النسبة"]}>
                {Object.entries(r.kpis).map(([k, v]) => (
                  <tr key={k}>
                    <td>{KPI_AR[k] ?? k}</td>
                    <td className="tabular-nums">{formatNumber(v.from)}</td>
                    <td className="tabular-nums">{formatNumber(v.to)}</td>
                    <td className="font-semibold tabular-nums">{pct(v.rate)}</td>
                  </tr>
                ))}
              </DataTable>
            </Panel>
            <Panel title="كل الأحداث">
              <DataTable caption="عدد كل حدث" head={["الحدث", "أشخاص", "مرات"]}>
                {Object.entries(r.events).map(([k, v]) => (
                  <tr key={k}>
                    <td>
                      {STEP_AR[k] ?? k} <span dir="ltr" className="font-mono text-[0.6875rem] text-muted-foreground">{k}</span>
                    </td>
                    <td className="tabular-nums">{formatNumber(v.actors)}</td>
                    <td className="tabular-nums">{formatNumber(v.events)}</td>
                  </tr>
                ))}
              </DataTable>
            </Panel>
          </div>

          <Panel title="حسب المصدر" description="المصدر = أول زيارة (first touch) — نفس الشخص بيفضل في نفس المصدر.">
            <DataTable caption="القمع حسب المصدر" head={["المصدر", "صفحة هبوط", "حسابات", "بدأ الدفع", "دفع متوافق عليه", "إيراد"]}>
              {r.bySource.map((s) => (
                <tr key={s.source}>
                  <td dir="ltr" className="text-start font-medium">{s.source}</td>
                  <td className="tabular-nums">{formatNumber(s.landing)}</td>
                  <td className="tabular-nums">{formatNumber(s.registrations)}</td>
                  <td className="tabular-nums">{formatNumber(s.paymentsStarted)}</td>
                  <td className="tabular-nums">{formatNumber(s.approvedCustomers)}</td>
                  <td className="tabular-nums">{formatEgp(s.revenueMinor)}</td>
                </tr>
              ))}
            </DataTable>
          </Panel>

          <Panel title="تجارب A/B" description="قارن على العملاء اللي دفعوا واتوافق عليهم والإيراد — مش الضغطات. متعلنش فايز من عينة صغيرة.">
            <DataTable caption="نتايج التجارب" head={["التجربة", "النسخة", "صفحة هبوط", "ضغط الزرار", "حسابات", "دفعوا", "إيراد", "تحويل"]}>
              {r.byVariant.map((v) => (
                <tr key={`${v.experiment}:${v.variant}`}>
                  <td>{EXPERIMENT_LABELS[v.experiment as ExperimentKey] ?? v.experiment}</td>
                  <td className="font-semibold">{v.variant}</td>
                  <td className="tabular-nums">{formatNumber(v.landing)}</td>
                  <td className="tabular-nums">{formatNumber(v.ctaClicks)}</td>
                  <td className="tabular-nums">{formatNumber(v.registrations)}</td>
                  <td className="tabular-nums">{formatNumber(v.approvedCustomers)}</td>
                  <td className="tabular-nums">{formatEgp(v.revenueMinor)}</td>
                  <td className="tabular-nums">
                    {pct(v.conversion)}
                    {v.smallSample ? <span className="ms-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-amber-200 ring-1 ring-amber-500/25">عينة صغيرة</span> : null}
                  </td>
                </tr>
              ))}
            </DataTable>
          </Panel>

          <AdSpendPanel from={from} to={to} onChange={() => report.mutate()} />
        </>
      )}
    </Page>
  )
}

interface SpendRow {
  id: string
  day: string
  source: string
  amountMinor: number
  note: string | null
}

/** Manual ad spend (Meta etc.) — feeds "cost per approved customer". */
function AdSpendPanel({ from, to, onChange }: { from: string; to: string; onChange: () => void }) {
  const list = useSWR<{ items: SpendRow[] }>(`/api/admin/funnel/spend?from=${from}&to=${to}`, fetcher)
  const [form, setForm] = useState({ day: to, source: "facebook", amount: "", note: "" })
  const [busy, setBusy] = useState(false)

  async function add(e: FormEvent) {
    e.preventDefault()
    const amountMinor = Math.round(Number(form.amount) * 100)
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) return toast.error("اكتب مبلغ صحيح")
    setBusy(true)
    try {
      await api("/api/admin/funnel/spend", { body: { day: form.day, source: form.source.trim(), amountMinor, note: form.note.trim() || null } })
      setForm((f) => ({ ...f, amount: "", note: "" }))
      await list.mutate()
      onChange()
      toast.success("اتسجل الصرف")
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    try {
      await api(`/api/admin/funnel/spend/${id}`, { method: "DELETE" })
      await list.mutate()
      onChange()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <Panel title="صرف الإعلانات" description="سجّل صرف كل يوم لكل مصدر (بنفس اسم utm_source) — بيستخدم في تكلفة العميل الدافع." padded>
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-[10rem_10rem_10rem_minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="s-day">اليوم</Label>
          <Input id="s-day" type="date" dir="ltr" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-src">المصدر</Label>
          <Input id="s-src" dir="ltr" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-amt">المبلغ (ج.م)</Label>
          <Input id="s-amt" dir="ltr" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-note">ملاحظة</Label>
          <Input id="s-note" value={form.note} maxLength={200} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </div>
        <Button type="submit" disabled={busy}>
          <TrendingUp aria-hidden /> سجّل
        </Button>
      </form>
      <div className="mt-5">
        {list.error ? (
          <ErrorState message={errorMessage(list.error)} onRetry={() => list.mutate()} />
        ) : !list.data ? (
          <LoadingRows rows={2} />
        ) : list.data.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">مفيش صرف متسجل في الفترة دي.</p>
        ) : (
          <DataTable caption="صرف الإعلانات" head={["اليوم", "المصدر", "المبلغ", "ملاحظة", ""]}>
            {list.data.items.map((s) => (
              <tr key={s.id}>
                <td>{formatDate(s.day, false)}</td>
                <td dir="ltr" className="text-start">{s.source}</td>
                <td className="tabular-nums">{formatEgp(s.amountMinor)}</td>
                <td className="text-muted-foreground">{s.note ?? "—"}</td>
                <td className="text-end">
                  <Button size="sm" variant="ghost" aria-label="امسح" onClick={() => void remove(s.id)}>
                    <Trash2 aria-hidden />
                  </Button>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </div>
    </Panel>
  )
}
