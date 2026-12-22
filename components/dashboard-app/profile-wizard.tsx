"use client"

import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import { AlertCircle, Check, Plus, X } from "lucide-react"
import { api } from "@/lib/client/api"
import { Steps, cardBase } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { FIELD_ERROR, FIELD_HELP, FIELD_LABEL, FIELD_OPTIONAL } from "@/components/ui/field"
import { cn } from "@/lib/utils"
import { BusinessTypeMultiPicker } from "@/components/inputs/business-type-picker"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { errorMessage, type BusinessProfile } from "./shared"

/**
 * Progressive business onboarding (also used to edit a profile). Only the
 * business name and the main offer are required; everything else can be
 * skipped and filled later.
 */

// The two required answers come first; everything after them can be skipped («تخطى واحفظ دلوقتي»).
const STEPS = ["شغلك", "تفاصيل", "مين عميلك", "فين"]

export interface ProfileDraft {
  businessName: string
  industry: string
  website: string
  description: string
  services: string[]
  mainOffer: string
  idealCustomers: string
  targetCategories: string[]
  targetGovernorates: string[]
  notes: string
}

export function draftFrom(p?: BusinessProfile | null): ProfileDraft {
  return {
    businessName: p?.businessName ?? "",
    industry: p?.industry ?? "",
    website: p?.website ?? "",
    description: p?.description ?? "",
    services: p?.services ?? [],
    mainOffer: p?.mainOffer ?? "",
    idealCustomers: p?.idealCustomers ?? "",
    targetCategories: p?.targetCategories ?? [],
    targetGovernorates: p?.targetGovernorates ?? [],
    notes: p?.notes ?? "",
  }
}

function Q({ label, hint, htmlFor, required, children }: { label: string; hint?: string; htmlFor?: string; required?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className={FIELD_LABEL}>
        {label}
        {required ? <span className="ms-1 text-destructive-ink" aria-hidden>*</span> : <span className={cn("ms-1.5", FIELD_OPTIONAL)}>(اختياري)</span>}
      </label>
      {children}
      {hint ? <p className={FIELD_HELP}>{hint}</p> : null}
    </div>
  )
}

function FieldErr({ text }: { text: string }) {
  return (
    <p role="alert" className={FIELD_ERROR}>
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {text}
    </p>
  )
}

function Chips({ options, value, onChange, label }: { options: { key: string; ar: string }[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.key)
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.key) : [...value, o.key])}
            className={cn(
              "inline-flex h-11 items-center gap-1 rounded-full border px-3.5 text-sm transition-colors duration-[var(--dur-1)] md:h-9",
              on ? "border-primary/30 bg-accent font-semibold text-accent-foreground" : "border-border-strong bg-card text-foreground hover:bg-canvas",
            )}
          >
            {on ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
            {o.ar}
          </button>
        )
      })}
    </div>
  )
}

function ServicesInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState("")
  const add = () => {
    const t = text.trim()
    if (!t || value.includes(t) || value.length >= 10) return
    onChange([...value, t])
    setText("")
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          id="services"
          value={text}
          maxLength={120}
          placeholder="مثلًا: صيانة كاميرات"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              add()
            }
          }}
        />
        <Button type="button" variant="outline" onClick={add} disabled={!text.trim()}>
          <Plus aria-hidden /> ضيف
        </Button>
      </div>
      {value.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((s) => (
            <li key={s} className="inline-flex h-9 items-center gap-1 rounded-full bg-accent ps-3 pe-1 text-sm text-accent-foreground">
              {s}
              <button type="button" aria-label={`شيل ${s}`} onClick={() => onChange(value.filter((v) => v !== s))} className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground">
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export function ProfileWizard({
  initial,
  profileId,
  onSaved,
  submitLabel = "احفظ ملف شغلك",
}: {
  initial?: BusinessProfile | null
  profileId?: string
  onSaved: (p: BusinessProfile) => void
  submitLabel?: string
}) {
  const [step, setStep] = useState(0)
  const [d, setD] = useState<ProfileDraft>(() => draftFrom(initial))
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileDraft, string>>>({})
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof ProfileDraft>(k: K, v: ProfileDraft[K]) => setD((s) => ({ ...s, [k]: v }))

  function validate(upTo: number) {
    const e: typeof errors = {}
    if (upTo >= 0 && d.businessName.trim().length < 2) e.businessName = "اكتب اسم شغلك"
    if (upTo >= 0 && d.mainOffer.trim().length < 3) e.mainOffer = "اكتب الخدمة أو المنتج اللي عايز تجيبله عملاء"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (!validate(step)) return
    setStep((s) => Math.min(STEPS.length - 1, s + 1))
  }

  async function save() {
    if (!validate(STEPS.length)) {
      setStep(0)
      return
    }
    setBusy(true)
    try {
      const body = {
        businessName: d.businessName.trim(),
        industry: d.industry.trim() || null,
        website: d.website.trim() || null,
        description: d.description.trim() || null,
        services: d.services,
        mainOffer: d.mainOffer.trim(),
        idealCustomers: d.idealCustomers.trim() || null,
        targetCategories: d.targetCategories,
        targetGovernorates: d.targetGovernorates,
        targetCities: initial?.targetCities ?? [],
        notes: d.notes.trim() || null,
      }
      const res = profileId
        ? await api<{ profile: BusinessProfile }>(`/api/profiles/${profileId}`, { method: "PATCH", body })
        : await api<{ profile: BusinessProfile }>("/api/profiles", { body })
      toast.success("حفظنا ملف شغلك.")
      onSaved(res.profile)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const last = step === STEPS.length - 1
  return (
    <div className={cn(cardBase, "p-5 sm:p-6")}>
      <div className="mb-6 overflow-x-auto">
        <Steps steps={STEPS} current={step} />
      </div>
      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (last) void save()
          else next()
        }}
      >
        {step === 0 ? (
          <>
            <Q label="اسم شغلك" htmlFor="businessName" required>
              <Input id="businessName" fieldSize="lg" maxLength={120} value={d.businessName} onChange={(e) => set("businessName", e.target.value)} aria-invalid={!!errors.businessName} />
              {errors.businessName ? <FieldErr text={errors.businessName} /> : null}
            </Q>
            <Q label="إنت بتبيع إيه بالظبط؟ إيه أهم خدمة أو منتج عايز تجيبله عملاء؟" htmlFor="mainOffer" required hint="عليها بنبني سبب الاختيار والرسالة الأولى لكل عميل.">
              <Textarea id="mainOffer" rows={2} maxLength={300} placeholder="مثلًا: تركيب كاميرات مراقبة للمحلات والمخازن" value={d.mainOffer} onChange={(e) => set("mainOffer", e.target.value)} aria-invalid={!!errors.mainOffer} />
              {errors.mainOffer ? <FieldErr text={errors.mainOffer} /> : null}
            </Q>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Q label="مجال شغلك" htmlFor="industry" hint="مثلًا: أنظمة أمان، تسويق رقمي، توريدات مكتبية">
              <Input id="industry" fieldSize="lg" maxLength={120} value={d.industry} onChange={(e) => set("industry", e.target.value)} />
            </Q>
            <Q label="الموقع الإلكتروني" htmlFor="website">
              <Input id="website" fieldSize="lg" dir="ltr" maxLength={300} placeholder="example.com" value={d.website} onChange={(e) => set("website", e.target.value)} />
            </Q>
            <Q label="وصف قصير لشغلك" htmlFor="description" hint="جملتين بيوضحوا إنت مين وبتشتغل إزاي.">
              <Textarea id="description" rows={3} maxLength={1500} value={d.description} onChange={(e) => set("description", e.target.value)} />
            </Q>

            <Q label="خدمات أو منتجات تانية" htmlFor="services" hint="لحد 10. بنختار منها الأنسب لكل عميل.">
              <ServicesInput value={d.services} onChange={(v) => set("services", v)} />
            </Q>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Q label="مين العملاء اللي تحب تشتغل معاهم؟" htmlFor="idealCustomers" hint="اوصف عميلك المثالي بكلامك.">
              <Textarea id="idealCustomers" rows={3} maxLength={800} placeholder="مثلًا: محلات الإلكترونيات والموبايلات اللي عندها مخزن" value={d.idealCustomers} onChange={(e) => set("idealCustomers", e.target.value)} />
            </Q>
            <Q label="أنواع الأنشطة اللي بتستهدفها" htmlFor="target-types" hint="اختار لحد 10 أنواع. بتظهرلك في أول القايمة لما تجهّز حملة.">
              <BusinessTypeMultiPicker id="target-types" value={d.targetCategories} onChange={(v) => set("targetCategories", v)} max={10} />
            </Q>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Q label="بتستهدف أنهي مناطق؟">
              <Chips label="المحافظات" options={GOVERNORATES} value={d.targetGovernorates} onChange={(v) => set("targetGovernorates", v)} />
            </Q>
            <Q label="ملاحظات إضافية" htmlFor="notes" hint="أي حاجة تساعدنا نفهم استهدافك أكتر، مثلًا: بنشتغل مع المحلات الكبيرة بس.">
              <Textarea id="notes" rows={3} maxLength={1500} value={d.notes} onChange={(e) => set("notes", e.target.value)} />
            </Q>
          </>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {step > 0 ? (
            <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => setStep((s) => s - 1)}>
              رجوع
            </Button>
          ) : null}
          <Button type="submit" size="lg" disabled={busy}>
            {last ? (busy ? "بنحفظ…" : submitLabel) : "التالي"}
          </Button>
          {!last && step >= 1 ? (
            <Button type="button" variant="ghost" size="lg" disabled={busy} onClick={() => void save()}>
              تخطى واحفظ دلوقتي
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  )
}
