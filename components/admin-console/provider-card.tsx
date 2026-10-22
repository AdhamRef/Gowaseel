"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { CheckCircle2, Database, ExternalLink, FlaskConical, History, Pencil, Plug, PlugZap, XCircle } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate, formatNumber } from "@/lib/client/format"
import { getCategory } from "@/server/taxonomy/categories"
import { getGovernorate } from "@/server/taxonomy/geo"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Callout, ErrorState, HueDot, LoadingRows, ProgressBar, StatusPill, cardBase } from "@/components/kit"
import { cn } from "@/lib/utils"
import { CIRCUIT_LABELS, ELIGIBILITY_LABELS, EstimateTag, HEALTH_LABELS, Note, Pill, RIGHTS_STATUS, USE_LABELS, UsageBar, egp, errMsg, num, pct, useRiskConfirm } from "./shared"
import { ProviderEditDialog } from "./provider-edit-dialog"
import { VersionList } from "./routing-policy-panel"
import type { ProviderConsoleRow, VersionRow } from "./types"

export function ProviderCard({ row, onChanged }: { row: ProviderConsoleRow; onChanged: () => void }) {
  const p = row.provider
  const m = row.metrics30d
  const { run, ask, dialog } = useRiskConfirm()
  const [editOpen, setEditOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [health, setHealth] = useState<{ ok: boolean; message: string; latencyMs: number } | null>(null)

  const toggleEnabled = async (enabled: boolean) => {
    setBusy(true)
    try {
      const res = await run((o) => api(`/api/admin/providers/${encodeURIComponent(p.key)}`, { method: "PATCH", body: { patch: { enabled }, ...o } }))
      if (res) {
        toast.success(enabled ? `${p.name} اتفعّل للبحث الجديد` : `${p.name} اتوقف للبحث الجديد`)
        onChanged()
      }
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  const testHealth = async () => {
    setBusy(true)
    try {
      const res = await api<{ ok: boolean; message: string; latencyMs: number }>(`/api/admin/providers/${encodeURIComponent(p.key)}/health`, { method: "POST" })
      setHealth(res)
      if (res.ok) toast.success(`الاتصال سليم (${res.latencyMs}ms)`)
      else toast.error(`الاتصال فشل: ${res.message}`)
      onChanged()
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  const rights = RIGHTS_STATUS[p.rightsStatus] ?? RIGHTS_STATUS.UNREVIEWED
  const hl = HEALTH_LABELS[p.health] ?? HEALTH_LABELS.UNKNOWN
  const external = !p.isDemo && p.adapterKey !== "local_cache"

  return (
    <article className={cn(cardBase, "overflow-hidden")} aria-labelledby={`prov-${p.key}`}>
      {dialog}
      <header className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
        <HueDot
          hue={!row.installed ? "coral" : !p.enabled ? "slate" : row.eligibility.eligible ? (p.isDemo ? "amber" : "teal") : "coral"}
          icon={p.isDemo ? <FlaskConical /> : p.adapterKey === "local_cache" ? <Database /> : <Plug />}
        />
        <div className="min-w-0">
          <h3 id={`prov-${p.key}`} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm font-semibold text-foreground">
            {p.name}
            <span dir="ltr" className="font-mono text-xs font-normal text-muted-foreground">
              {p.key} · adapter: {p.adapterKey} · v{p.configVersion}
            </span>
          </h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {row.installed ? <Pill tone="success">متثبت</Pill> : <Pill tone="danger">مش متثبت</Pill>}
            {p.isDemo ? <Pill tone="warning">تجريبي (بيانات وهمية)</Pill> : null}
            {p.adapterKey === "local_cache" ? <Pill>كاش / قاعدة بيانات مرخصة</Pill> : null}
            {row.eligibility.eligible ? <Pill tone="success">مؤهل للبحث الجديد</Pill> : <Pill tone="danger">غير مؤهل</Pill>}
            <Pill tone={rights.tone}>الحقوق: {rights.label}</Pill>
            <Pill tone={hl.tone}>الصحة: {hl.label}</Pill>
            <Pill>الأولوية {p.priority}</Pill>
          </div>
        </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <label className="me-1 flex h-7 items-center gap-2 text-[0.8125rem] font-medium text-foreground">
            <Switch checked={p.enabled} disabled={busy || !row.installed} onCheckedChange={toggleEnabled} aria-label={`تفعيل ${p.name}`} />
            {p.enabled ? "مفعّل" : "متوقف"}
          </label>
          <Button size="sm" variant="outline" onClick={testHealth} disabled={busy || !row.installed}>
            <PlugZap aria-hidden /> اختبر الاتصال
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)} disabled={!row.installed}>
            <Pencil aria-hidden /> تعديل
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setHistoryOpen(true)}>
            <History aria-hidden /> النسخ
          </Button>
        </div>
      </header>

      {!row.installed || !row.eligibility.eligible ? (
        <div className="space-y-2 border-b border-border px-4 py-3">
          {!row.installed ? <Note tone="danger">الـ adapter ده مش موجود في الكود المثبت — مينفعش يتفعّل. إضافة مصدر جديد محتاجة كتابة واختبار adapter (docs/PROVIDER_ADAPTER_CONTRACT.md).</Note> : null}
          {!row.eligibility.eligible ? (
            <Callout tone="danger" title="أسباب عدم الأهلية:">
              <ul className="mt-1 list-disc space-y-0.5 pr-5">
                {row.eligibility.reasons.map((r) => (
                  <li key={r}>
                    {ELIGIBILITY_LABELS[r] ?? r}{" "}
                    <span dir="ltr" className="font-mono text-[0.6875rem] opacity-70">
                      ({r})
                    </span>
                  </li>
                ))}
              </ul>
            </Callout>
          ) : null}
        </div>
      ) : null}

      <div className="grid divide-y divide-border lg:grid-cols-3 lg:divide-x lg:divide-y-0 lg:divide-x-reverse">
        {/* Rights + credentials */}
        <div className="space-y-3 p-4 text-[0.8125rem]">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">الحقوق وبيانات الدخول</h4>
          <p className="text-foreground">
            الاستخدامات المسموحة:{" "}
            {p.permittedUses.length ? p.permittedUses.map((u) => USE_LABELS[u] ?? u).join("، ") : <span className="text-rose-700">مفيش</span>}
          </p>
          {p.rightsReviewedAt ? <p className="text-xs text-muted-foreground">آخر مراجعة: {formatDate(p.rightsReviewedAt)}</p> : null}
          {p.rightsNotes ? <p className="whitespace-pre-wrap rounded-md border border-border bg-[#fafaf9] p-2 text-xs text-foreground">{p.rightsNotes}</p> : null}
          {row.adapter?.rightsSummary ? <p className="text-xs text-muted-foreground">ملخص الـ adapter: {row.adapter.rightsSummary}</p> : null}
          {row.adapter?.displayRestricted ? <p className="text-xs text-amber-800">شروط عرض مقيدة: مينفعش EXPORT أو REUSE (السيرفر بيمنعها).</p> : null}
          {row.adapter?.docsUrl ? (
            <a href={row.adapter.docsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline">
              توثيق المورد <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          ) : null}
          <div>
            <p className="mb-1.5 text-xs font-medium text-foreground">بيانات الدخول (من env vars على السيرفر):</p>
            {row.credentials.length === 0 ? (
              <p className="text-xs text-muted-foreground">مش محتاج بيانات دخول.</p>
            ) : (
              <ul className="space-y-1">
                {row.credentials.map((c) => (
                  <li key={c.envVar} className="flex items-center gap-2 text-xs">
                    {c.present ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="موجود" /> : <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-label="ناقص" />}
                    <code className="rounded-md bg-[#f1f1ef] px-1.5 py-0.5 font-mono text-[0.6875rem]" dir="ltr">
                      {c.envVar}
                    </code>
                    <span dir="ltr" className="truncate font-mono text-[0.6875rem] text-muted-foreground">
                      {c.present ? c.masked : "غير متضبط"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {row.credentials.some((c) => !c.present) ? <p className="mt-1.5 text-xs text-muted-foreground">اضبط الـ env var على السيرفر وأعد التشغيل — المفاتيح مبتتكتبش هنا أبدًا.</p> : null}
          </div>
          {row.adapter?.fields?.length ? <p className="text-xs text-muted-foreground">الحقول: {row.adapter.fields.join("، ")}</p> : null}
        </div>

        {/* Health + spend */}
        <div className="space-y-3 p-4 text-[0.8125rem]">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">الصحة والصرف</h4>
          <ul className="space-y-1 text-xs text-foreground">
            <li>آخر فحص: {formatDate(p.lastHealthCheckAt)}</li>
            {p.lastHealthMessage ? <li>الرسالة: {p.lastHealthMessage}</li> : null}
            <li>
              زمن الاستجابة: {p.lastLatencyMs !== null ? `${formatNumber(p.lastLatencyMs)}ms` : "—"} (متوسط 30 يوم: {m.avgLatencyMs !== null ? `${num(m.avgLatencyMs, 0)}ms` : "—"})
            </li>
            <li>
              أعطال آخر 24 ساعة: <strong className={row.failures24h ? "text-rose-700" : undefined}>{formatNumber(row.failures24h)}</strong>
            </li>
            <li>
              الـ circuit breaker: {CIRCUIT_LABELS[p.circuitState] ?? p.circuitState}
              {p.circuitState === "OPEN" && p.circuitOpenedUntil ? ` لحد ${formatDate(p.circuitOpenedUntil)}` : ""} · أعطال متتالية {p.consecutiveFailures}
            </li>
          </ul>
          {health ? (
            <p className={`text-xs ${health.ok ? "text-emerald-700" : "text-rose-700"}`}>
              نتيجة الاختبار: {health.ok ? "سليم" : "فشل"} — {health.message} ({health.latencyMs}ms)
            </p>
          ) : null}
          {row.pricing ? <PricingBlock pricing={row.pricing} /> : null}
          <div className={row.pricing?.freeMode ? "hidden" : "space-y-2.5 border-t border-border pt-3"}>
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              الصرف <EstimateTag>تقدير USAGE</EstimateTag>
            </div>
            <UsageBar label="النهارده" value={row.spend.today} cap={p.dailySpendCapEgp} />
            <UsageBar label="الشهر ده" value={row.spend.month} cap={p.monthlySpendCapEgp} />
            <p className="text-xs text-muted-foreground">أقصى صرف لكل بحث: {p.maxSpendPerJobEgp > 0 ? egp(p.maxSpendPerJobEgp) : <span className="text-rose-700">مش متحدد</span>}</p>
            {external && (p.dailySpendCapEgp <= 0 || p.monthlySpendCapEgp <= 0 || p.maxSpendPerJobEgp <= 0) ? <p className="text-xs text-rose-700">مصدر خارجي من غير سقوف صرف = غير مؤهل.</p> : null}
          </div>
          <div className="text-xs text-muted-foreground">
            <p>
              العملة <span className="font-mono">{p.currency}</span> · سعر الصرف {num(p.fxRateToEgp, 4)} ج.م · اتحدث {formatDate(p.fxRateUpdatedAt, false)}
            </p>
            {row.fxStale && p.currency !== "EGP" ? <p className="mt-1 font-semibold text-amber-800">سعر الصرف قديم (أكتر من 30 يوم) — حدّثه.</p> : null}
            {row.latestObservedCost ? (
              <p className="mt-1">
                آخر تكلفة ملاحظة: {num(row.latestObservedCost.costVendor, 4)} {row.latestObservedCost.currency} ({row.latestObservedCost.kind === "INVOICE" ? "فاتورة فعلية" : "تقدير USAGE"}) · {formatDate(row.latestObservedCost.at, false)}
              </p>
            ) : null}
          </div>
        </div>

        {/* Metrics */}
        <div className="space-y-3 p-4 text-[0.8125rem]">
          <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            مقاييس آخر 30 يوم <EstimateTag />
          </h4>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs [&_dd]:text-end [&_dd]:tabular-nums [&_dd]:text-foreground [&_dt]:text-muted-foreground">
            <dt>طلبات</dt>
            <dd>{formatNumber(m.calls)}</dd>
            <dt>سجلات خام</dt>
            <dd>{formatNumber(m.raw)}</dd>
            <dt>مؤهلة فريدة</dt>
            <dd>{formatNumber(m.qualified)}</dd>
            <dt>التكلفة</dt>
            <dd>{egp(m.costEgp)}</dd>
            <dt>لكل 1000 خام</dt>
            <dd>{egp(m.costPer1000RawEgp)}</dd>
            <dt>لكل 1000 مؤهل</dt>
            <dd className="font-semibold">{egp(m.costPer1000QualifiedEgp)}</dd>
            <dt>مكرر</dt>
            <dd>{pct(m.duplicatePct)}</dd>
            <dt>غير صالح</dt>
            <dd>{pct(m.unusablePct)}</dd>
            <dt>نسبة الكاش</dt>
            <dd>{m.cacheHitRate !== null ? pct(m.cacheHitRate * 100) : "N/A"}</dd>
            <dt>أخطاء</dt>
            <dd>{formatNumber(m.errors)}</dd>
          </dl>
          {row.coverage.length ? (
            <div className="border-t border-border pt-3">
              <p className="mb-1 text-xs font-medium text-foreground">أعلى خلايا التغطية:</p>
              <ul className="space-y-0.5 text-xs text-muted-foreground">
                {row.coverage.slice(0, 6).map((c, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span className="truncate">
                      {getGovernorate(c.governorateKey)?.ar ?? c.governorateKey ?? "—"} · {getCategory(c.categoryKey)?.ar ?? c.categoryKey ?? "بدون تصنيف"}
                    </span>
                    <span className="tabular-nums text-foreground">{formatNumber(c.count)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">مفيش تغطية متسجلة لسه.</p>
          )}
        </div>
      </div>

      {row.installed ? <ProviderEditDialog row={row} open={editOpen} onOpenChange={setEditOpen} run={run} onSaved={onChanged} /> : null}
      <ProviderVersionsDialog providerKey={p.key} current={p.configVersion} open={historyOpen} onOpenChange={setHistoryOpen} ask={ask} onChanged={onChanged} />
    </article>
  )
}

function ProviderVersionsDialog({
  providerKey,
  current,
  open,
  onOpenChange,
  ask,
  onChanged,
}: {
  providerKey: string
  current: number
  open: boolean
  onOpenChange: (o: boolean) => void
  ask: ReturnType<typeof useRiskConfirm>["ask"]
  onChanged: () => void
}) {
  const { data, error, isLoading, mutate } = useSWR<{ versions: VersionRow[] }>(open ? `/api/admin/providers/${encodeURIComponent(providerKey)}` : null, fetcher)
  const rollback = async (v: VersionRow) => {
    const reason = await ask({ title: `الرجوع لنسخة ${v.version} من ${providerKey}`, description: "هتتعمل نسخة جديدة بإعدادات النسخة دي (بما فيها التفعيل والحقوق والسقوف). للبحث الجديد بس.", risks: [], danger: true, confirmLabel: "ارجع للنسخة دي" })
    if (!reason) return
    try {
      await api(`/api/admin/providers/${encodeURIComponent(providerKey)}/rollback`, { method: "POST", body: { version: v.version, reason } })
      toast.success("تم الرجوع للنسخة")
      await mutate()
      onOpenChange(false)
      onChanged()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle>
            سجل نسخ <span dir="ltr" className="font-mono text-sm">{providerKey}</span>
          </DialogTitle>
          <DialogDescription>كل تعديل بيعمل نسخة جديدة. الرجوع مش بيمسح التاريخ.</DialogDescription>
        </DialogHeader>
        {error ? (
          <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
        ) : isLoading || !data ? (
          <LoadingRows rows={3} />
        ) : (
          <VersionList
            versions={data.versions}
            current={current}
            onRollback={rollback}
            summarize={(s) => `${s.enabled ? "مفعّل" : "متوقف"} · حقوق: ${String(s.rightsStatus ?? "—")} · سقف يومي ${String(s.dailySpendCapEgp ?? "—")} · شهري ${String(s.monthlySpendCapEgp ?? "—")} · لكل بحث ${String(s.maxSpendPerJobEgp ?? "—")}`}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

const PRICING_LABEL: Record<string, { label: string; tone: "success" | "info" | "neutral" }> = {
  FREE: { label: "مجاني", tone: "success" },
  FREE_TIER: { label: "حد مجاني", tone: "info" },
  PAID: { label: "مدفوع", tone: "neutral" },
}

/** Pricing model + free-mode quota usage (requests/records per day/month). */
function PricingBlock({ pricing }: { pricing: NonNullable<ProviderConsoleRow["pricing"]> }) {
  const unit = pricing.quota?.unit === "records" ? "نتيجة" : "طلب"
  const bars = pricing.freeMode && pricing.quota
    ? [
        pricing.quota.perDay !== undefined ? { label: "النهارده", used: pricing.usedToday, cap: pricing.quota.perDay } : null,
        pricing.quota.perMonth !== undefined ? { label: "الشهر ده", used: pricing.usedMonth, cap: pricing.quota.perMonth } : null,
      ].filter((b): b is { label: string; used: number; cap: number } => !!b)
    : []
  const meta = PRICING_LABEL[pricing.model] ?? PRICING_LABEL.PAID
  return (
    <div className="space-y-2.5 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-foreground">
        التسعير <StatusPill label={meta.label} tone={meta.tone} />
        {pricing.freeMode ? <StatusPill label="وضع مجاني" tone="success" dot /> : null}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        {pricing.summary}{" "}
        {pricing.pricingUrl ? (
          <a href={pricing.pricingUrl} target="_blank" rel="noopener noreferrer" className="text-[#4338ca] hover:underline">
            صفحة الأسعار
          </a>
        ) : null}
      </p>
      {bars.map((b) => {
        const ratio = b.cap > 0 ? Math.min(1, b.used / b.cap) : 1
        return (
          <div key={b.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-foreground">الحد المجاني — {b.label}</span>
              <span className="tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">{formatNumber(b.used)}</span> / {formatNumber(b.cap)} {unit}
              </span>
            </div>
            <ProgressBar value={Math.round(ratio * 100)} max={100} label={`الحد المجاني ${b.label}`} tone={ratio >= 0.9 ? "danger" : ratio >= 0.7 ? "amber" : "emerald"} />
          </div>
        )
      })}
      {pricing.freeMode ? (
        <p className="text-xs leading-5 text-muted-foreground">مفيش سعر متسجل، فالمصدر شغال في الوضع المجاني: بنوقفه قبل ما يعدّي الحد المجاني ونكمّل بالمصدر التالي. لو سجّلت سعر من «التكاليف والهوامش» هيتحول لمدفوع وتطبّق سقوف الصرف.</p>
      ) : null}
    </div>
  )
}
