"use client"

import { useState, type ReactNode, type RefObject } from "react"
import useSWR from "swr"
import { fetcher } from "@/lib/client/api"
import { StatusPill } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, parseIntStrict } from "./shared"
import { ConfigEditor, FormSection, type ConfigResponse } from "./config-editor"
import { splitEmails, supportErrors, type SupportConfig } from "./queue-logic"

type SupportValue = SupportConfig & Record<string, unknown>

/** What the buyer (or the owner) misses while a field is empty. */
function EmptyNote({ empty, children }: { empty: boolean; children: ReactNode }) {
  if (!empty) return null
  return <p className="rounded-md bg-muted px-3 py-2 text-meta text-muted-foreground">طول ما ده فاضي: {children}</p>
}

/**
 * The `support` setting. Every value is the owner's own: nothing is suggested
 * or prefilled, and each empty field says what stays hidden because of it.
 */
export function SupportSettings({ onOpenVodafone }: { onOpenVodafone: () => void }) {
  return (
    <ConfigEditor<SupportValue> configKey="support" title="الدعم والتنبيهات" description="اللي العميل بيشوفه وقت الدفع، ومين يوصله خبر لما حد يحوّل.">
      {({ value, builder }) => <SupportForm initial={value} builder={builder} onOpenVodafone={onOpenVodafone} />}
    </ConfigEditor>
  )
}

function SupportForm({ initial, builder, onOpenVodafone }: { initial: SupportValue; builder: RefObject<(() => SupportValue | null) | null>; onOpenVodafone: () => void }) {
  const [whatsapp, setWhatsapp] = useState(initial.businessWhatsapp ?? "")
  const [hours, setHours] = useState(initial.supportHoursAr ?? "")
  const [windowText, setWindowText] = useState(initial.reviewWindowMinutes === null || initial.reviewWindowMinutes === undefined ? "" : String(initial.reviewWindowMinutes))
  const [emails, setEmails] = useState((initial.alertEmails ?? []).join("\n"))
  const [errors, setErrors] = useState<Partial<Record<keyof SupportConfig, string>>>({})
  // The receiver name is saved with the wallet, so it is shown here and edited there.
  const vodafone = useSWR<ConfigResponse<{ recipientName: string }>>("/api/admin/settings?key=payments.vodafoneCash", fetcher)
  const receiver = vodafone.data?.value.recipientName?.trim() ?? ""

  builder.current = () => {
    const minutes = windowText.trim() ? parseIntStrict(windowText) : null
    const next: SupportConfig = {
      businessWhatsapp: whatsapp.trim(),
      supportHoursAr: hours.trim(),
      reviewWindowMinutes: minutes,
      alertEmails: splitEmails(emails).map((e) => e.toLowerCase()),
      alertWhatsapp: initial.alertWhatsapp ?? "",
    }
    const errs = supportErrors(next)
    if (windowText.trim() && minutes === null) errs.reviewWindowMinutes = "اكتب عدد الدقايق رقم صحيح."
    setErrors(errs)
    return Object.keys(errs).length ? null : { ...initial, ...next }
  }

  return (
    <>
      <FormSection title="اسم المستلم" description="الاسم اللي العميل بيتأكد منه قبل ما يحوّل.">
        <div className="flex flex-wrap items-center gap-3">
          {vodafone.data ? receiver ? <span className="text-base font-semibold text-foreground">{receiver}</span> : <StatusPill tone="warning" label="لسه فاضي" /> : <span className="text-sm text-muted-foreground">{vodafone.error ? "معرفناش نقراه دلوقتي." : "بنقراه..."}</span>}
          <Button type="button" variant="outline" size="sm" onClick={onOpenVodafone}>
            عدّله مع المحفظة
          </Button>
        </div>
        <EmptyNote empty={!!vodafone.data && !receiver}>العميل مش هيشوف اسم يقارنه قبل التحويل، ودي أكتر حاجة بتقلقه.</EmptyNote>
      </FormSection>

      <FormSection title="واتساب الشغل" description="العميل بيضغط عليه لو وقف في الدفع.">
        <Field label="رقم واتساب الشغل" error={errors.businessWhatsapp}>
          {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="tel" maxLength={32} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num max-w-xs" />}
        </Field>
        <EmptyNote empty={!whatsapp.trim()}>كارت صاحب الموقع في صفحات الدفع بيستخدم الرقم اللي في صفحة «تواصل معانا»، وباقي زراير واتساب مخفية.</EmptyNote>
      </FormSection>

      <FormSection title="مواعيد الدعم" description="اكتبها زي ما العميل هيقراها.">
        <Field label="مواعيد الرد" error={errors.supportHoursAr}>
          {({ id, describedBy, invalid }) => <Input id={id} maxLength={160} value={hours} onChange={(e) => setHours(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
        </Field>
        <EmptyNote empty={!hours.trim()}>سطر المواعيد مش بيظهر في صفحة الدفع.</EmptyNote>
      </FormSection>

      <FormSection title="مدة المراجعة" description="وعد للعميل، فاكتب بس اللي هتقدر تلتزم بيه.">
        <Field label="أقصى وقت للمراجعة (بالدقايق)" error={errors.reviewWindowMinutes} hint="من 5 لحد 10080 (أسبوع). ألوان الانتظار في صندوق التحويلات بتمشي عليه.">
          {({ id, describedBy, invalid }) => <Input id={id} dir="ltr" inputMode="numeric" value={windowText} onChange={(e) => setWindowText(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="num max-w-[10rem]" />}
        </Field>
        <EmptyNote empty={!windowText.trim()}>مفيش أي وعد بوقت بيظهر للعميل، وعندك بنعتبر التحويل متأخر بعد ساعتين.</EmptyNote>
      </FormSection>

      <FormSection title="إيميلات التنبيه" description="بيوصلها خبر أول ما عميل يرفع صورة تحويل.">
        <Field label="الإيميلات" error={errors.alertEmails} hint="إيميل في كل سطر، لحد 10.">
          {({ id, describedBy, invalid }) => <Textarea id={id} dir="ltr" rows={3} value={emails} onChange={(e) => setEmails(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} />}
        </Field>
        <EmptyNote empty={!emails.trim()}>التنبيه بيظهر جوه لوحة الأدمن بس، ومعاه الإيميلات المتسجّلة على السيرفر لو فيه.</EmptyNote>
      </FormSection>
    </>
  )
}
