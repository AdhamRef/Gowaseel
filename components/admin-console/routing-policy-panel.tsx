"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowDown, ArrowUp, History, Power, Trash2, Plus } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { ErrorState, HueDot, LoadingRows, Panel, StatusPill } from "@/components/kit"
import { FormSection } from "@/components/admin-app/config-editor"
import { cn } from "@/lib/utils"
import { EstimateTag, Field, NativeSelect, Note, errMsg, parseNum, useRiskConfirm, egp } from "./shared"
import type { ProviderConsoleRow, RoutingPolicy, VersionRow } from "./types"

export const ROUTING_MODES: Record<RoutingPolicy["mode"], { label: string; help: string }> = {
  MANUAL_PRIMARY: { label: "يدوي: أساسي + بدائل بالترتيب", help: "بيستخدم المصدر الأساسي اللي انت اخترته، ولو مش متاح أو الميزانية خلصت بيروح للبدائل بالترتيب اللي حددته. أكتر وضع متوقع." },
  CHEAPEST_ELIGIBLE: { label: "الأرخص من المؤهلين", help: "بيرتب المصادر المؤهلة حسب تكلفة السجل المؤهل المتوقعة (ملاحظة آخر 30 يوم، أو تقدير المعادلة لو مفيش بيانات)." },
  QUALITY_FIRST: { label: "الجودة الأول", help: "بيرتب حسب نسبة النتائج المؤهلة الفريدة من الخام (آخر 30 يوم)، والأولوية بتفك التعادل." },
  AUTO_BALANCED: { label: "متوازن تلقائي", help: "بيوازن بين الجودة والتكلفة (نسبة التأهيل لكل جنيه)، والأولوية بتفك التعادل." },
}

interface PolicyResponse {
  policy: RoutingPolicy
  versions: VersionRow[]
}

type Draft = {
  mode: RoutingPolicy["mode"]
  primaryProviderKey: string
  fallbackChain: string[]
  useCacheFirst: boolean
  targetGrossMarginPct: string
  maxInternalCostPerRecordEgp: string
  infraCostPerRecordEgp: string
  paymentCostPct: string
  globalDailySpendCapEgp: string
}

function toDraft(p: RoutingPolicy): Draft {
  return {
    mode: p.mode,
    primaryProviderKey: p.primaryProviderKey ?? "",
    fallbackChain: [...p.fallbackChain],
    useCacheFirst: p.useCacheFirst,
    targetGrossMarginPct: String(p.targetGrossMarginPct),
    maxInternalCostPerRecordEgp: String(p.maxInternalCostPerRecordEgp),
    infraCostPerRecordEgp: String(p.infraCostPerRecordEgp),
    paymentCostPct: String(p.paymentCostPct),
    globalDailySpendCapEgp: String(p.globalDailySpendCapEgp),
  }
}

export function RoutingPolicyPanel({ providers, onChanged }: { providers: ProviderConsoleRow[]; onChanged: () => void }) {
  const { data, error, isLoading, mutate } = useSWR<PolicyResponse>("/api/admin/routing-policy", fetcher, { revalidateOnFocus: false })
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const { run, ask, dialog } = useRiskConfirm()

  useEffect(() => {
    if (data?.policy) setDraft(toDraft(data.policy))
  }, [data?.policy])

  if (error) return <ErrorState message={errMsg(error)} onRetry={() => mutate()} />
  if (isLoading || !data || !draft) return <LoadingRows rows={3} />
  const policy = data.policy

  const routable = providers.filter((r) => r.provider.adapterKey !== "local_cache")
  const nameOf = (k: string) => providers.find((r) => r.provider.key === k)?.provider.name ?? k
  const eligibleOf = (k: string) => providers.find((r) => r.provider.key === k)?.eligibility.eligible
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d))

  const send = (patch: Record<string, unknown>) => (o: { confirm?: boolean; reason?: string }) =>
    api<{ policy: RoutingPolicy }>("/api/admin/routing-policy", { method: "PATCH", body: { patch, ...o } })

  const buildPatch = () => {
    const patch: Record<string, unknown> = {}
    if (draft.mode !== policy.mode) patch.mode = draft.mode
    const primary = draft.primaryProviderKey || null
    if (primary !== policy.primaryProviderKey) patch.primaryProviderKey = primary
    if (JSON.stringify(draft.fallbackChain) !== JSON.stringify(policy.fallbackChain)) patch.fallbackChain = draft.fallbackChain
    if (draft.useCacheFirst !== policy.useCacheFirst) patch.useCacheFirst = draft.useCacheFirst
    for (const k of ["targetGrossMarginPct", "maxInternalCostPerRecordEgp", "infraCostPerRecordEgp", "paymentCostPct", "globalDailySpendCapEgp"] as const) {
      const n = parseNum(draft[k])
      if (n === undefined) throw new Error("في رقم مش صحيح في الإعدادات")
      if (n !== policy[k]) patch[k] = n
    }
    return patch
  }

  const save = async () => {
    let patch: Record<string, unknown>
    try {
      patch = buildPatch()
    } catch (e) {
      toast.error(errMsg(e))
      return
    }
    if (!Object.keys(patch).length) {
      toast.info("مفيش تغييرات")
      return
    }
    setSaving(true)
    try {
      const res = await run(send(patch))
      if (res) {
        toast.success(`اتحفظت سياسة التوجيه (نسخة ${res.policy.version}) — هتتطبق على عمليات البحث الجديدة بس`)
        await mutate()
        onChanged()
      }
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setSaving(false)
    }
  }

  const toggleKill = async () => {
    const turningOn = !policy.killSwitch
    const reason = await ask({
      title: turningOn ? "إيقاف كل عمليات البحث الجديدة (Kill switch)" : "إعادة تشغيل البحث",
      description: turningOn
        ? "أي بحث جديد هيترفض فورًا لحد ما ترجّع التشغيل. العمليات الشغالة دلوقتي مش هتتأثر بالقرار ده."
        : "عمليات البحث الجديدة هترجع تشتغل بسياسة التوجيه الحالية.",
      risks: [],
      danger: turningOn,
      confirmLabel: turningOn ? "أيوه، وقّف البحث" : "شغّل البحث",
    })
    if (!reason) return
    try {
      await send({ killSwitch: turningOn })({ confirm: true, reason })
      toast.success(turningOn ? "البحث الجديد اتوقف" : "البحث رجع يشتغل")
      await mutate()
      onChanged()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  const rollback = async (v: VersionRow) => {
    const reason = await ask({ title: `الرجوع لنسخة سياسة التوجيه رقم ${v.version}`, description: "هتتعمل نسخة جديدة بنفس إعدادات النسخة دي. هتتطبق على عمليات البحث الجديدة بس.", risks: [], danger: true, confirmLabel: "ارجع للنسخة دي" })
    if (!reason) return
    try {
      await api("/api/admin/routing-policy", { method: "POST", body: { version: v.version, reason } })
      toast.success("تم الرجوع للنسخة")
      setHistoryOpen(false)
      await mutate()
      onChanged()
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  const addable = routable.filter((r) => !draft.fallbackChain.includes(r.provider.key) && r.provider.key !== draft.primaryProviderKey)
  const move = (i: number, dir: -1 | 1) => {
    const c = [...draft.fallbackChain]
    const j = i + dir
    if (j < 0 || j >= c.length) return
    ;[c[i], c[j]] = [c[j], c[i]]
    set("fallbackChain", c)
  }

  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          سياسة التوجيه <StatusPill label={`نسخة ${policy.version}`} tone="info" />
        </span>
      }
      description={`آخر تعديل: ${formatDate(policy.updatedAt)}`}
      actions={
        <Button variant="outline" size="sm" onClick={() => setHistoryOpen(true)}>
          <History aria-hidden /> سجل النسخ
        </Button>
      }
      padded={false}
    >
      {dialog}
      <div className={cn("flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between", policy.killSwitch ? "border-[#f6cdd6] bg-[#fef5f7]" : "border-border bg-[#fafaf9]")}>
        <div className="flex items-start gap-2.5">
          <HueDot hue={policy.killSwitch ? "coral" : "emerald"} icon={<Power />} size="sm" />
          <div>
            <p className={cn("text-[0.8125rem] font-semibold", policy.killSwitch ? "text-[#7c1530]" : "text-foreground")}>{policy.killSwitch ? "Kill switch شغال — البحث الجديد متوقف" : "Kill switch مقفول — البحث شغال طبيعي"}</p>
            <p className="text-xs text-muted-foreground">بيوقف كل عمليات البحث الجديدة فورًا في حالة صرف غير متوقع أو مشكلة في المصدر.</p>
          </div>
        </div>
        <Button size="sm" variant={policy.killSwitch ? "default" : "destructive"} onClick={toggleKill}>
          <Power aria-hidden /> {policy.killSwitch ? "رجّع البحث" : "وقّف كل البحث الجديد"}
        </Button>
      </div>

      <div className="divide-y divide-border">
        <FormSection title="المصدر والوضع" description="إزاي بيتم اختيار المصدر لكل بحث جديد.">
          <Field id="policy-mode" label="وضع التوجيه" hint={ROUTING_MODES[draft.mode].help}>
            <NativeSelect id="policy-mode" value={draft.mode} onChange={(v) => set("mode", v as Draft["mode"])}>
              {(Object.keys(ROUTING_MODES) as Draft["mode"][]).map((m) => (
                <option key={m} value={m}>
                  {ROUTING_MODES[m].label} ({m})
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="policy-primary" label="المصدر الأساسي" hint="في الأوضاع التلقائية بيتم الترتيب تلقائيًا، لكن الأساسي بيفضل مرجع للوضع اليدوي.">
            <NativeSelect id="policy-primary" value={draft.primaryProviderKey} onChange={(v) => set("primaryProviderKey", v)}>
              <option value="">— مفيش —</option>
              {routable.map((r) => (
                <option key={r.provider.key} value={r.provider.key}>
                  {r.provider.name} ({r.provider.key}){r.eligibility.eligible ? "" : " — غير مؤهل"}
                  {r.provider.isDemo ? " — تجريبي" : ""}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {draft.primaryProviderKey && eligibleOf(draft.primaryProviderKey) === false ? <Note tone="warning">المصدر الأساسي المختار مش مؤهل دلوقتي — هيتخطى لحد ما تصلّح أسباب عدم الأهلية.</Note> : null}
        </FormSection>

        <FormSection title="سلسلة البدائل (بالترتيب)" description="البدائل بتستخدم بس لو المصدر مسموح له يكون بديل (fallbackEligible) وجوه الميزانية. المصادر التجريبية مش بتتخلط مع الحقيقية.">
          <div>
            {draft.fallbackChain.length === 0 ? (
              <p className="text-[0.8125rem] text-muted-foreground">مفيش بدائل.</p>
            ) : (
              <ol className="divide-y divide-border overflow-hidden rounded-md border border-border">
                {draft.fallbackChain.map((k, i) => (
                  <li key={k} className="flex items-center gap-2 bg-white px-2.5 py-1 text-[0.8125rem]">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f1f1ef] text-[0.6875rem] font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-foreground">{nameOf(k)}</span>{" "}
                      <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                        {k}
                      </span>
                      {eligibleOf(k) === false ? <StatusPill className="mr-2" label="غير مؤهل" tone="danger" /> : null}
                    </span>
                    <Button size="icon" variant="ghost" className="size-7" aria-label={`حرّك ${k} لفوق`} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="size-7" aria-label={`حرّك ${k} لتحت`} disabled={i === draft.fallbackChain.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="size-7 text-rose-700 hover:text-rose-800" aria-label={`شيل ${k}`} onClick={() => set("fallbackChain", draft.fallbackChain.filter((x) => x !== k))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ol>
            )}
            {addable.length ? (
              <div className="mt-2 flex items-center gap-2">
                <Plus className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <NativeSelect ariaLabel="أضف مصدر بديل" value="" onChange={(v) => v && draft.fallbackChain.length < 10 && set("fallbackChain", [...draft.fallbackChain, v])}>
                  <option value="">+ أضف بديل…</option>
                  {addable.map((r) => (
                    <option key={r.provider.key} value={r.provider.key}>
                      {r.provider.name} ({r.provider.key})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
          </div>
        </FormSection>

        <FormSection title="الكاش" description="بيقلل الصرف: بيستخدم السجلات المسموح إعادة استخدامها والطازة قبل أي مورد مدفوع.">
          <div className="flex h-9 items-center gap-3">
            <Switch id="policy-cache" checked={draft.useCacheFirst} onCheckedChange={(v) => set("useCacheFirst", v)} />
            <Label htmlFor="policy-cache" className="text-[0.8125rem]">
              الكاش / قاعدة البيانات المرخصة الأول
            </Label>
          </div>
        </FormSection>

        <FormSection
          title="أهداف الهامش والتكلفة"
          description={
            <span className="mt-1 inline-flex">
              <EstimateTag>أرقام داخلية</EstimateTag>
            </span>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="p-margin" label="الهامش الإجمالي المستهدف ٪">
              <Input id="p-margin" type="number" min={0} max={100} step="0.1" className="tabular-nums" value={draft.targetGrossMarginPct} onChange={(e) => set("targetGrossMarginPct", e.target.value)} />
            </Field>
            <Field id="p-maxcost" label="أقصى تكلفة داخلية للسجل (ج.م)">
              <Input id="p-maxcost" type="number" min={0} step="0.001" className="tabular-nums" value={draft.maxInternalCostPerRecordEgp} onChange={(e) => set("maxInternalCostPerRecordEgp", e.target.value)} />
            </Field>
            <Field id="p-infra" label="تكلفة البنية التحتية للسجل (ج.م)" hint="تقدير">
              <Input id="p-infra" type="number" min={0} step="0.001" className="tabular-nums" value={draft.infraCostPerRecordEgp} onChange={(e) => set("infraCostPerRecordEgp", e.target.value)} />
            </Field>
            <Field id="p-pay" label="تكلفة الدفع/الإدارة ٪" hint="نسبة من الإيراد">
              <Input id="p-pay" type="number" min={0} max={100} step="0.1" className="tabular-nums" value={draft.paymentCostPct} onChange={(e) => set("paymentCostPct", e.target.value)} />
            </Field>
            <Field id="p-gcap" label="السقف اليومي العام لكل المصادر (ج.م)" hint={Number(draft.globalDailySpendCapEgp) > 0 ? `حاليًا ${egp(policy.globalDailySpendCapEgp)}` : "0 = مفيش سقف عام (السقوف لكل مصدر لسه شغالة)"}>
              <Input id="p-gcap" type="number" min={0} step="1" className="tabular-nums" value={draft.globalDailySpendCapEgp} onChange={(e) => set("globalDailySpendCapEgp", e.target.value)} />
            </Field>
          </div>
        </FormSection>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border bg-[#fafaf9] px-4 py-3">
        <Button onClick={save} disabled={saving}>
          {saving ? "بيتحفظ…" : "احفظ سياسة التوجيه"}
        </Button>
        <Button variant="outline" onClick={() => setDraft(toDraft(policy))} disabled={saving}>
          تراجع عن التعديلات
        </Button>
        <p className="text-xs text-muted-foreground">تغيير المصدر الأساسي أو الوضع محتاج تأكيد وسبب. التغييرات بتطبق على عمليات البحث الجديدة بس.</p>
      </div>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent dir="rtl" className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle>سجل نسخ سياسة التوجيه</DialogTitle>
            <DialogDescription>الرجوع لنسخة بيعمل نسخة جديدة بنفس الإعدادات (مش بيمسح التاريخ).</DialogDescription>
          </DialogHeader>
          <VersionList versions={data.versions} current={policy.version} onRollback={rollback} summarize={(s) => `${String(s.mode ?? "")} · أساسي: ${String(s.primaryProviderKey ?? "—")} · بدائل: ${Array.isArray(s.fallbackChain) ? (s.fallbackChain as string[]).join("، ") || "—" : "—"}${s.killSwitch ? " · KILL SWITCH" : ""}`} />
        </DialogContent>
      </Dialog>
    </Panel>
  )
}

export function VersionList({ versions, current, onRollback, summarize }: { versions: VersionRow[]; current: number; onRollback: (v: VersionRow) => void; summarize?: (s: Record<string, unknown>) => string }) {
  if (!versions.length) return <p className="text-[0.8125rem] text-muted-foreground">مفيش نسخ متسجلة لسه.</p>
  return (
    <ul className="divide-y divide-border">
      {versions.map((v) => (
        <li key={v.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 text-[0.8125rem]">
            <p className="flex items-center gap-2 font-medium text-foreground">
              نسخة {v.version} {v.version === current ? <StatusPill label="الحالية" tone="success" /> : null}
            </p>
            <p className="text-xs text-muted-foreground">{formatDate(v.createdAt)}</p>
            {v.reason ? <p className="mt-1 text-foreground">السبب: {v.reason}</p> : null}
            {summarize ? <p className="mt-1 font-mono text-[0.6875rem] leading-5 text-muted-foreground">{summarize(v.snapshot ?? {})}</p> : null}
          </div>
          {v.version !== current ? (
            <Button size="sm" variant="outline" className="shrink-0" onClick={() => onRollback(v)}>
              ارجع للنسخة دي
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
