"use client"

import { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { Coins, Eye, Package, Pencil, Plus, Star, Tag } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { Callout, DataTable, EmptyState, ErrorState, HueDot, KpiCard, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ConfirmDialog, errorMessage, Field, parseEgpToMinor, parseIntStrict, useBusy } from "@/components/admin-app/shared"
import { ChoiceSelect } from "@/components/inputs/choice-select"

type Library = "NONE" | "BASIC" | "FULL"
const LIBRARY_LABEL: Record<Library, string> = { NONE: "من غير مكتبة", BASIC: "مكتبة — وصول أساسي", FULL: "مكتبة — وصول كامل" }

interface CreditPackage {
  id: string
  key: string
  name: string
  description: string | null
  priceMinor: number
  currency: string
  credits: number
  aiInsights: number | null
  deepResearch: number | null
  exportAllowed: boolean | null
  tagline: string | null
  featured: boolean | null
  compareAtCredits: number | null
  offerEndsAt: string | null
  libraryAccess: string | null
  replacementGuarantee: boolean | null
  prioritySupport: boolean | null
  enabled: boolean
  sortOrder: number
}

interface FormState {
  key: string
  name: string
  description: string
  price: string
  credits: string
  aiInsights: string
  deepResearch: string
  exportAllowed: boolean
  tagline: string
  featured: boolean
  compareAtCredits: string
  offerEndsAt: string
  libraryAccess: Library
  replacementGuarantee: boolean
  prioritySupport: boolean
  sortOrder: string
  enabled: boolean
}

const EMPTY: FormState = {
  key: "", name: "", description: "", price: "", credits: "", aiInsights: "0", deepResearch: "0", exportAllowed: true,
  tagline: "", featured: false, compareAtCredits: "", offerEndsAt: "", libraryAccess: "NONE", replacementGuarantee: false, prioritySupport: false,
  sortOrder: "0", enabled: true,
}

const asLibrary = (v: string | null): Library => (v === "BASIC" || v === "FULL" ? v : "NONE")

function PackageDialog({ open, onOpenChange, editing, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; editing: CreditPackage | null; onSaved: () => void }) {
  const [form, setForm] = useState<FormState>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [initFor, setInitFor] = useState<string | null>(null)
  const { busy, run } = useBusy()

  // Initialize form whenever the dialog opens for a different target.
  const target = open ? editing?.id ?? "new" : null
  if (target !== initFor) {
    setInitFor(target)
    setErrors({})
    setForm(
      editing
        ? {
            key: editing.key, name: editing.name, description: editing.description ?? "", price: String(editing.priceMinor / 100), credits: String(editing.credits),
            aiInsights: String(editing.aiInsights ?? 0), deepResearch: String(editing.deepResearch ?? 0), exportAllowed: editing.exportAllowed !== false,
            tagline: editing.tagline ?? "", featured: editing.featured === true, compareAtCredits: editing.compareAtCredits ? String(editing.compareAtCredits) : "",
            offerEndsAt: editing.offerEndsAt ? editing.offerEndsAt.slice(0, 10) : "", libraryAccess: asLibrary(editing.libraryAccess),
            replacementGuarantee: editing.replacementGuarantee === true, prioritySupport: editing.prioritySupport === true,
            sortOrder: String(editing.sortOrder), enabled: editing.enabled,
          }
        : EMPTY,
    )
  }

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function submit() {
    const errs: Partial<Record<keyof FormState, string>> = {}
    if (!editing && !/^[a-z0-9-]{2,40}$/.test(form.key)) errs.key = "حروف إنجليزي صغيرة وأرقام وشرطة بس (٢–٤٠)."
    if (!form.name.trim() || form.name.trim().length > 80) errs.name = "الاسم مطلوب (لحد ٨٠ حرف)."
    if (form.description.length > 300) errs.description = "الوصف لحد ٣٠٠ حرف."
    const priceMinor = parseEgpToMinor(form.price)
    if (priceMinor === null || priceMinor < 100 || priceMinor > 100_000_000) errs.price = "السعر لازم يكون من ١ جنيه لـ ١,٠٠٠,٠٠٠ جنيه (لحد رقمين بعد العلامة العشرية)."
    const credits = parseIntStrict(form.credits)
    if (credits === null || credits < 1 || credits > 1_000_000) errs.credits = "عدد الكريدت رقم صحيح من ١ لـ ١,٠٠٠,٠٠٠."
    const aiInsights = parseIntStrict(form.aiInsights)
    if (aiInsights === null || aiInsights < 0 || aiInsights > 1_000_000) errs.aiInsights = "رقم صحيح من ٠."
    const deepResearch = parseIntStrict(form.deepResearch)
    if (deepResearch === null || deepResearch < 0 || deepResearch > 100_000) errs.deepResearch = "رقم صحيح من ٠."
    const compareAtCredits = form.compareAtCredits.trim() ? parseIntStrict(form.compareAtCredits) : null
    if (form.compareAtCredits.trim() && (compareAtCredits === null || credits === null || compareAtCredits < 1 || compareAtCredits >= credits)) {
      errs.compareAtCredits = "لازم يكون أقل من عدد الكريدت (العدد اللي الباقة كانت بتديه قبل العرض)."
    }
    if (form.tagline.length > 120) errs.tagline = "لحد ١٢٠ حرف."
    const sortOrder = parseIntStrict(form.sortOrder)
    if (sortOrder === null || sortOrder < 0 || sortOrder > 1000) errs.sortOrder = "الترتيب من ٠ لـ ١٠٠٠."
    setErrors(errs)
    if (Object.keys(errs).length) return
    const data = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      priceMinor: priceMinor as number,
      credits: credits as number,
      aiInsights: aiInsights as number,
      deepResearch: deepResearch as number,
      exportAllowed: form.exportAllowed,
      tagline: form.tagline.trim() || null,
      featured: form.featured,
      compareAtCredits,
      // End of the offer day (Cairo is UTC+2/+3; 21:00 UTC is just before midnight there).
      offerEndsAt: form.offerEndsAt ? `${form.offerEndsAt}T21:00:00.000Z` : null,
      libraryAccess: form.libraryAccess,
      replacementGuarantee: form.replacementGuarantee,
      prioritySupport: form.prioritySupport,
      sortOrder: sortOrder as number,
      enabled: form.enabled,
    }
    await run(async () => {
      try {
        if (editing) await api("/api/admin/packages", { method: "PATCH", body: { id: editing.id, patch: data } })
        else await api("/api/admin/packages", { method: "POST", body: { key: form.key, ...data } })
        toast.success(editing ? "الباقة اتعدّلت" : "الباقة اتضافت")
        onOpenChange(false)
        onSaved()
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent dir="rtl" className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle>{editing ? `تعديل باقة ${editing.name}` : "باقة جديدة"}</DialogTitle>
          <DialogDescription>التعديلات بتأثر على الطلبات الجديدة بس؛ الطلبات القديمة محتفظة بسعرها وكريدتها.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <Field label="المفتاح (key)" required={!editing} error={errors.key} hint={editing ? "المفتاح مينفعش يتغير." : "مثال: starter-100"}>
            {({ id, describedBy, invalid }) => (
              <Input id={id} dir="ltr" disabled={!!editing} className="font-mono text-xs" value={form.key} onChange={(e) => set("key", e.target.value.toLowerCase())} aria-invalid={invalid} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="الاسم" required error={errors.name}>
            {({ id, describedBy, invalid }) => <Input id={id} maxLength={80} value={form.name} onChange={(e) => set("name", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
          </Field>
          <Field label="الوصف" error={errors.description}>
            {({ id, describedBy, invalid }) => <Textarea id={id} rows={2} maxLength={300} value={form.description} onChange={(e) => set("description", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="السعر (جنيه)" required error={errors.price}>
              {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
            </Field>
            <Field label="الكريدت (شركات)" required error={errors.credits}>
              {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="numeric" value={form.credits} onChange={(e) => set("credits", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
            </Field>
            <Field label="الترتيب" error={errors.sortOrder}>
              {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="numeric" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="تحليلات الذكاء الاصطناعي" error={errors.aiInsights} hint="تحليل + رسالة تواصل لكل شركة. عادةً = عدد الكريدت.">
              {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="numeric" value={form.aiInsights} onChange={(e) => set("aiInsights", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
            </Field>
            <Field label="البحث المتعمق" error={errors.deepResearch} hint="عدد المواقع اللي ممكن نقراها بالتفصيل.">
              {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="numeric" value={form.deepResearch} onChange={(e) => set("deepResearch", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
            </Field>
          </div>
          <fieldset className="space-y-4 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">مميزات الباقة (بتظهر في صفحة الأسعار)</legend>
            <Field label="جملة تحت الاسم" error={errors.tagline} hint="مثال: الانطلاقة المثالية لتجربة جوميكسو.">
              {({ id, describedBy, invalid }) => <Input id={id} maxLength={120} value={form.tagline} onChange={(e) => set("tagline", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="عرض: كانت بتدي كام شركة؟" error={errors.compareAtCredits} hint="بيظهر «١٠٠٠ بدل ٥٠٠». فاضي = من غير عرض.">
                {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="numeric" value={form.compareAtCredits} onChange={(e) => set("compareAtCredits", e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
              </Field>
              <Field label="العرض لحد يوم" hint="بعده العرض بيختفي لوحده. فاضي = من غير تاريخ.">
                {({ id, describedBy }) => <Input id={id} type="date" dir="ltr" value={form.offerEndsAt} onChange={(e) => set("offerEndsAt", e.target.value)} aria-describedby={describedBy} />}
              </Field>
            </div>
            <div className="space-y-1.5">
              <Label id="pkg-library-label">مكتبة جوميكسو</Label>
              <ChoiceSelect
                value={form.libraryAccess}
                onChange={(v) => set("libraryAccess", v)}
                options={(Object.keys(LIBRARY_LABEL) as Library[]).map((v) => ({ v, label: LIBRARY_LABEL[v] }))}
                labelledBy="pkg-library-label"
              />
              <p className="text-xs text-muted-foreground">بتتفتح للعميل أول ما الدفع يتوافق عليه. الشركات اللي بياخدها من المكتبة بتتحسب من رصيده.</p>
            </div>
            <div className="flex items-center gap-3">
              <Switch id="pkg-replace" checked={form.replacementGuarantee} onCheckedChange={(v) => set("replacementGuarantee", v)} />
              <Label htmlFor="pkg-replace">ضمان استبدال أي رقم مش شغال</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch id="pkg-priority" checked={form.prioritySupport} onCheckedChange={(v) => set("prioritySupport", v)} />
              <Label htmlFor="pkg-priority">دعم فني بأولوية</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch id="pkg-featured" checked={form.featured} onCheckedChange={(v) => set("featured", v)} />
              <Label htmlFor="pkg-featured">الباقة اللي بننصح بيها (تتميّز في صفحة الأسعار)</Label>
            </div>
          </fieldset>
          <div className="flex items-center gap-3">
            <Switch id="pkg-export" checked={form.exportAllowed} onCheckedChange={(v) => set("exportAllowed", v)} />
            <Label htmlFor="pkg-export">{form.exportAllowed ? "التصدير Excel/CSV مسموح" : "التصدير غير مسموح"}</Label>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="pkg-enabled" checked={form.enabled} onCheckedChange={(v) => set("enabled", v)} />
            <Label htmlFor="pkg-enabled">{form.enabled ? "ظاهرة للعملاء" : "مخفية"}</Label>
          </div>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button type="submit" disabled={busy}>{busy ? "جاري الحفظ..." : "احفظ"}</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>إلغاء</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Derived from the package list itself — no extra request. */
function PackageKpis({ items }: { items: CreditPackage[] }) {
  const enabled = items.filter((p) => p.enabled)
  const perCredit = enabled.map((p) => Math.round(p.priceMinor / p.credits))
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <KpiCard label="كل الباقات" value={formatNumber(items.length)} hue="amber" icon={<Package />} />
      <KpiCard label="ظاهرة للعملاء" value={formatNumber(enabled.length)} hue="emerald" icon={<Eye />} hint={items.length - enabled.length ? `${formatNumber(items.length - enabled.length)} متوقفة` : "كلها ظاهرة"} />
      <KpiCard label="سعر الكريدت (الباقات الظاهرة)" value={perCredit.length ? `${formatEgp(Math.min(...perCredit))} – ${formatEgp(Math.max(...perCredit))}` : "—"} hue="blue" icon={<Tag />} />
    </div>
  )
}

export default function AdminPackagesPage() {
  const { data, error, isLoading, mutate } = useSWR<{ items: CreditPackage[] }>("/api/admin/packages", fetcher)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<CreditPackage | null>(null)
  const [toggle, setToggle] = useState<CreditPackage | null>(null)
  const { busy, run } = useBusy()

  async function doToggle() {
    if (!toggle) return
    await run(async () => {
      try {
        await api("/api/admin/packages", { method: "PATCH", body: { id: toggle.id, patch: { enabled: !toggle.enabled } } })
        toast.success(toggle.enabled ? "الباقة اتوقفت" : "الباقة اتفعّلت")
        setToggle(null)
        await mutate()
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })
  }

  return (
    <Page>
      <PageHeader
        title="الباقات"
        icon={<Package />}
        hue="amber"
        description="الباقات اللي العملاء بيشتروها بفودافون كاش: شركات + تحليلات ذكاء اصطناعي + بحث متعمق."
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus aria-hidden /> باقة جديدة
          </Button>
        }
      />
      <Callout tone="info">أي تعديل بيأثر على الطلبات الجديدة بس. المميزات (المكتبة، الضمان، الدعم بأولوية) بتتسجّل مع كل طلب وقت إنشائه.</Callout>

      {data && data.items.length > 0 ? <PackageKpis items={data.items} /> : null}

      <Panel title="باقات الكريدت" description={data ? `${formatNumber(data.items.length)} باقة` : undefined} padded={!!data && data.items.length > 0 && !error}>
        {error ? (
          <div className="p-4">
            <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
          </div>
        ) : isLoading || !data ? (
          <div className="p-4">
            <LoadingRows />
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={<Package />}
            title="مفيش باقات"
            description="ضيف أول باقة أو شغّل الـ seed."
            action={
              <Button
                onClick={() => {
                  setEditing(null)
                  setDialogOpen(true)
                }}
              >
                <Plus aria-hidden /> باقة جديدة
              </Button>
            }
          />
        ) : (
          <DataTable
            className="-mb-4"
            caption="باقات الكريدت"
            head={[
              <span key="o" className="block text-end">الترتيب</span>,
              "الباقة",
              <span key="p" className="block text-end">السعر</span>,
              <span key="c" className="block text-end">الكريدت</span>,
              <span key="ai" className="block text-end">تحليلات / بحث متعمق</span>,
              <span key="u" className="block text-end">سعر الكريدت</span>,
              "الحالة",
              <span key="a" className="block text-end">إجراءات</span>,
            ]}
          >
            {data.items.map((p) => (
              <tr key={p.id}>
                <td className="w-16 text-end tabular-nums text-muted-foreground">{formatNumber(p.sortOrder)}</td>
                <td>
                  <div className="flex items-start gap-2.5">
                    <HueDot hue={p.enabled ? "amber" : "slate"} icon={<Coins />} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                        {p.name}
                        {p.featured ? <Star className="h-3.5 w-3.5 fill-current text-amber-500" aria-label="بننصح بيها" /> : null}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground" dir="ltr">
                        {p.key}
                      </div>
                      {p.description ? <div className="mt-0.5 text-xs text-muted-foreground">{p.description}</div> : null}
                      <div className="mt-1 flex flex-wrap gap-1">
                        {asLibrary(p.libraryAccess) !== "NONE" ? <StatusPill label={LIBRARY_LABEL[asLibrary(p.libraryAccess)]} tone="info" /> : null}
                        {p.replacementGuarantee ? <StatusPill label="ضمان استبدال" tone="neutral" /> : null}
                        {p.prioritySupport ? <StatusPill label="دعم بأولوية" tone="neutral" /> : null}
                        {p.compareAtCredits ? <StatusPill label={`عرض: بدل ${formatNumber(p.compareAtCredits)}`} tone="warning" /> : null}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="text-end font-medium tabular-nums text-foreground">{formatEgp(p.priceMinor)}</td>
                <td className="text-end tabular-nums">{formatNumber(p.credits)}</td>
                <td className="text-end tabular-nums text-muted-foreground">
                  {formatNumber(p.aiInsights ?? 0)} / {formatNumber(p.deepResearch ?? 0)}
                  {p.exportAllowed === false ? <div className="text-xs">من غير تصدير</div> : null}
                </td>
                <td className="text-end tabular-nums text-muted-foreground">{formatEgp(Math.round(p.priceMinor / p.credits))}</td>
                <td>{p.enabled ? <StatusPill label="ظاهرة" tone="success" dot /> : <StatusPill label="متوقفة" tone="neutral" dot />}</td>
                <td>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(p)
                        setDialogOpen(true)
                      }}
                    >
                      <Pencil aria-hidden /> تعديل
                    </Button>
                    <Button size="sm" variant={p.enabled ? "ghost" : "soft"} onClick={() => setToggle(p)}>
                      {p.enabled ? "إيقاف" : "تفعيل"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Panel>

      <PackageDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} onSaved={() => mutate()} />
      <ConfirmDialog
        open={!!toggle}
        onOpenChange={(o) => !o && setToggle(null)}
        busy={busy}
        destructive={toggle?.enabled}
        title={toggle?.enabled ? "إيقاف الباقة؟" : "تفعيل الباقة؟"}
        description={toggle?.enabled ? "الباقة هتختفي من صفحة الشراء. الطلبات المفتوحة عليها مش هتتأثر." : "الباقة هتظهر للعملاء في صفحة الشراء."}
        confirmLabel={toggle?.enabled ? "أيوه، وقّفها" : "أيوه، فعّلها"}
        onConfirm={() => void doToggle()}
      />
    </Page>
  )
}
