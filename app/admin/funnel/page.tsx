"use client"

import { useState, type FormEvent } from "react"
import { EXPERIMENTS, EXPERIMENT_LABELS, type ExperimentKey } from "@/lib/experiments"
import useSWR from "swr"
import { toast } from "sonner"
import { Banknote, Repeat, Target, Trash2, Users } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatEgp, formatNumber } from "@/lib/client/format"
import { Callout, ErrorState, LoadingRows, Page, PageHeader, Panel, ProgressBar } from "@/components/kit"
import { StageStrip } from "@/components/admin-app/admin-stage"
import { DataTable } from "@/components/admin-app/auto-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/admin-console/shared"
import { AdminTabs } from "@/components/admin-app/admin-tabs"
import { eventLabel, kpiLabel } from "@/components/admin-app/funnel-labels"
import { presetRange, type RangePreset } from "@/components/admin-app/queue-logic"
import { errorMessage } from "@/components/admin-app/shared"
import { cn } from "@/lib/utils"
import type { FunnelReport } from "@/server/analytics/report"

const pct = (r: number | null | undefined) => (r === null || r === undefined ? "—" : `${formatNumber(Math.round(r * 1000) / 10)}%`)

/**
 * Funnel report (spec §15): step counts in people, conversion and drop-off,
 * KPI ratios, revenue from APPROVED payments only, cost per approved customer
 * from manually entered ad spend, and breakdowns by source and A/B arm.
 */
export default function FunnelPage() {
  const [preset, setPreset] = useState<RangePreset>("30")
  const [{ from, to }, setRange] = useState(() => presetRange(30))
  const [source, setSource] = useState("")
  const [exp, setExp] = useState("")
  const qs = new URLSearchParams({ from, to, ...(source ? { source } : {}), ...(exp ? { exp } : {}) }).toString()
  const report = useSWR<FunnelReport>(`/api/admin/funnel?${qs}`, fetcher, { keepPreviousData: true })
  const r = report.data
  // Later steps can be larger than the first (older visitors), so the widest step sets the scale.
  const maxActors = Math.max(1, ...(r?.steps ?? []).map((s) => s.actors))

  // Where most people stop: the step the largest number never reached.
  const steps = r?.steps ?? []
  const worst = steps.reduce((best, s, i) => (i > 0 && (s.dropOff ?? 0) > (steps[best]?.dropOff ?? 0) ? i : best), 0)

  return (
    <Page className="space-y-6">
      <PageHeader
        title="رحلة الزائر"
        description="الناس بتقف فين من أول ما تفتح الموقع لحد ما تدفع وتشتري تاني. الأعداد بالأشخاص، والإيراد من التحويلات اللي اتقبلت بس."
      />

      <div className="space-y-4">
        <AdminTabs<RangePreset>
          label="الفترة"
          value={preset}
          onChange={(p) => {
            setPreset(p)
            if (p !== "custom") setRange(presetRange(Number(p)))
          }}
          options={[
            { value: "7", label: "آخر 7 أيام" },
            { value: "30", label: "آخر 30 يوم" },
            { value: "90", label: "آخر 90 يوم" },
            { value: "custom", label: "فترة تانية" },
          ]}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {preset === "custom" ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="f-from">من</Label>
                <Input id="f-from" type="date" dir="ltr" value={from} max={to} onChange={(e) => e.target.value && setRange((r) => ({ ...r, from: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-to">لحد</Label>
                <Input id="f-to" type="date" dir="ltr" value={to} min={from} onChange={(e) => e.target.value && setRange((r) => ({ ...r, to: e.target.value }))} />
              </div>
            </>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="f-source">جايين منين</Label>
            <NativeSelect id="f-source" value={source} onChange={setSource}>
              <option value="">كل المصادر</option>
              {(r?.sources ?? []).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-exp">التجربة</Label>
            <NativeSelect id="f-exp" value={exp} onChange={setExp}>
              <option value="">كل الزوار</option>
              {(Object.keys(EXPERIMENTS) as ExperimentKey[]).flatMap((k) => EXPERIMENTS[k].map((v) => `${k}:${v}`)).map((x) => (
                <option key={x} value={x}>
                  {EXPERIMENT_LABELS[x.split(":")[0] as ExperimentKey]} — {x.split(":")[1]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>
      </div>

      {report.error ? (
        <ErrorState message={errorMessage(report.error)} onRetry={() => report.mutate()} />
      ) : !r ? (
        <LoadingRows rows={6} />
      ) : (
        <>
          {r.truncated ? <Callout tone="warning">الفترة فيها أحداث كتير. النتيجة هنا مبنية على أول 250 ألف حدث. ضيّق الفترة.</Callout> : null}
          <StageStrip
            items={[
              { label: "الإيراد", value: formatEgp(r.money.revenueMinor), hue: "emerald", icon: <Banknote /> },
              { label: "عملاء دفعوا", value: formatNumber(r.money.approvedCustomers), hue: "blue", icon: <Users />, hint: r.money.revenuePerCustomerMinor !== null ? `${formatEgp(r.money.revenuePerCustomerMinor)} لكل عميل` : "—" },
              { label: "تكلفة العميل اللي دفع", value: r.money.costPerApprovedCustomerMinor !== null ? formatEgp(r.money.costPerApprovedCustomerMinor) : "—", hue: "amber", icon: <Target />, hint: `صرف إعلانات ${formatEgp(r.money.adSpendMinor)}` },
              { label: "نسبة الشراء تاني", value: pct(r.money.repeatRate), hue: "violet", icon: <Repeat />, hint: `${formatNumber(r.money.repeatCustomers)} عميل` },
            ]}
            note={
              worst > 0 ? (
                <>
                  أكتر مكان الناس بتقف فيه: بعد «{eventLabel(steps[worst - 1].name)}» وقبل «{eventLabel(steps[worst].name)}».{" "}
                  <strong className="num font-semibold text-white">{formatNumber(steps[worst].dropOff ?? 0)} شخص</strong> ما كمّلوش.
                </>
              ) : undefined
            }
          />

          <Panel title="خطوة خطوة" description="كام شخص وصل لكل خطوة، ونسبتهم من اللي قبلها." padded>
            <ol className="space-y-1">
              {r.steps.map((s, i) => (
                <li key={s.name} className={cn("-mx-3 grid items-center gap-x-4 gap-y-1.5 rounded-xl px-3 py-2 sm:grid-cols-[14rem_minmax(0,1fr)_18rem]", i === worst && i > 0 && "bg-warning-soft")}>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-foreground">
                    <span className="num w-5 text-meta font-medium text-muted-foreground" aria-hidden>{i + 1}</span>
                    {eventLabel(s.name)}
                    {i === worst && i > 0 ? <span className="text-xs font-semibold text-warning-ink">أكبر وقفة</span> : null}
                  </span>
                  <ProgressBar value={s.actors} max={maxActors} label={eventLabel(s.name)} tone={s.name === "payment_approved" ? "emerald" : "brand"} />
                  <span className="num text-meta text-muted-foreground">
                    <strong className="text-sm text-foreground">{formatNumber(s.actors)}</strong> شخص
                    {s.fromPrevious !== null ? ` · ${pct(s.fromPrevious)} من اللي قبلها` : ""}
                    {s.dropOff ? ` · ${formatNumber(s.dropOff)} ما وصلوش` : ""}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>

          <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
            <Panel title="من خطوة لخطوة">
              <DataTable className="[&_table]:min-w-0" caption="مؤشرات التحويل" head={["المؤشر", "بدأوا", "كمّلوا", "النسبة"]}>
                {Object.entries(r.kpis).map(([k, v]) => (
                  <tr key={k}>
                    <td>{kpiLabel(k)}</td>
                    <td className="num">{formatNumber(v.from)}</td>
                    <td className="num">{formatNumber(v.to)}</td>
                    <td className="font-semibold num">{pct(v.rate)}</td>
                  </tr>
                ))}
              </DataTable>
            </Panel>
            <Panel title="كل الأحداث" padded={false}>
              <details>
              <summary className="flex min-h-14 cursor-pointer items-center px-5 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-6">اعرض عدد كل حدث اتسجّل</summary>
              <div className="border-t border-border p-5 sm:p-6">
              <DataTable className="[&_table]:min-w-0" caption="عدد كل حدث" head={["الحدث", "أشخاص", "مرات"]}>
                {Object.entries(r.events).map(([k, v]) => (
                  <tr key={k}>
                    <td>{eventLabel(k)}</td>
                    <td className="num">{formatNumber(v.actors)}</td>
                    <td className="num">{formatNumber(v.events)}</td>
                  </tr>
                ))}
              </DataTable>
              </div>
              </details>
            </Panel>
          </div>

          <Panel title="جايين منين" description="أول مكان الشخص جه منه، وبيفضل متحسب عليه.">
            <DataTable caption="رحلة الزائر حسب المصدر" head={["المصدر", "فتحوا الموقع", "حسابات", "طلبوا دفع", "دفعوا", "إيراد"]}>
              {r.bySource.map((s) => (
                <tr key={s.source}>
                  <td className="font-medium"><bdi>{s.source === "direct" ? "مباشر" : s.source}</bdi></td>
                  <td className="num">{formatNumber(s.landing)}</td>
                  <td className="num">{formatNumber(s.registrations)}</td>
                  <td className="num">{formatNumber(s.paymentsStarted)}</td>
                  <td className="num">{formatNumber(s.approvedCustomers)}</td>
                  <td className="num">{formatEgp(s.revenueMinor)}</td>
                </tr>
              ))}
            </DataTable>
          </Panel>

          <Panel title="التجارب" description="قارن باللي دفعوا والإيراد، مش بالضغطات. وما تحكمش على عينة صغيرة.">
            <DataTable caption="نتايج التجارب" head={["التجربة", "النسخة", "فتحوا الموقع", "ضغط الزرار", "حسابات", "دفعوا", "إيراد", "تحويل"]}>
              {r.byVariant.map((v) => (
                <tr key={`${v.experiment}:${v.variant}`}>
                  <td>{EXPERIMENT_LABELS[v.experiment as ExperimentKey] ?? v.experiment}</td>
                  <td className="font-semibold">{v.variant}</td>
                  <td className="num">{formatNumber(v.landing)}</td>
                  <td className="num">{formatNumber(v.ctaClicks)}</td>
                  <td className="num">{formatNumber(v.registrations)}</td>
                  <td className="num">{formatNumber(v.approvedCustomers)}</td>
                  <td className="num">{formatEgp(v.revenueMinor)}</td>
                  <td className="num">
                    {pct(v.conversion)}
                    {v.smallSample ? <span className="ms-1.5 rounded bg-warning-soft px-1.5 py-0.5 text-xs font-semibold text-warning-ink ring-1 ring-warning/25">عينة صغيرة</span> : null}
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
    <Panel title="صرف الإعلانات" description="سجّل صرف كل يوم لكل مصدر، وبيه بنحسب تكلفة العميل اللي دفع." padded>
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
        <Button type="submit" loading={busy}>
          سجّل الصرف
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
                <td><bdi>{s.source}</bdi></td>
                <td className="num">{formatEgp(s.amountMinor)}</td>
                <td className="text-muted-foreground">{s.note ?? "—"}</td>
                <td className="text-end">
                  <Button size="sm" variant="ghost" aria-label={`امسح صرف ${s.source} يوم ${formatDate(s.day, false)}`} onClick={() => void remove(s.id)}>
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
