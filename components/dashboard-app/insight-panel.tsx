"use client"

import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import { Eye, Lightbulb, MessageCircle, Mail, Target, Info, ExternalLink } from "lucide-react"
import { api } from "@/lib/client/api"
import { HueDot, StatusPill, focusRing, type Hue } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { CopyButton, PROSPECT_STATUS, errorMessage, type InsightView, type ProspectStatus, type ResultRow } from "./shared"
import { leadContact, whatsappHref } from "./result-card"

function Section({ icon, hue, title, children }: { icon: ReactNode; hue: Hue; title: string; children: ReactNode }) {
  return (
    <section className="py-4">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
        <HueDot hue={hue} icon={icon} size="xs" />
        {title}
      </h3>
      <div className="space-y-2 text-sm leading-6 text-foreground">{children}</div>
    </section>
  )
}

const STATUS_ORDER: ProspectStatus[] = ["SAVED", "CONTACTED", "INTERESTED", "NOT_INTERESTED"]

/** Lightweight prospecting status (not a CRM). Click the active status again to reset it. */
export function ProspectStatusControl({ row, onChanged }: { row: ResultRow; onChanged?: (s: ProspectStatus) => void }) {
  const [status, setStatus] = useState<ProspectStatus>(row.prospectStatus)
  const [busy, setBusy] = useState(false)
  async function change(next: ProspectStatus) {
    const target = next === status ? "NEW" : next
    setBusy(true)
    try {
      await api(`/api/results/${row.resultId}`, { method: "PATCH", body: { prospectStatus: target } })
      setStatus(target)
      onChanged?.(target)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div role="group" aria-label="حالة التواصل" className="flex flex-wrap gap-1.5">
      {STATUS_ORDER.map((s) => (
        <Button key={s} type="button" size="sm" variant={status === s ? "default" : "outline"} disabled={busy} aria-pressed={status === s} onClick={() => void change(s)}>
          {PROSPECT_STATUS[s].label}
        </Button>
      ))}
    </div>
  )
}

/** Editable suggested message with copy + restore. Edits are saved for this lead only. */
function MessageEditor({ resultId, kind, value, suggested, label, waPhone }: { resultId: string; kind: "whatsapp" | "email"; value: string; suggested: string; label: string; waPhone?: string | null }) {
  const [text, setText] = useState(value)
  const [saved, setSaved] = useState(value)
  const [busy, setBusy] = useState(false)
  const dirty = text !== saved
  async function save(next: string | null) {
    setBusy(true)
    try {
      await api(`/api/results/${resultId}`, { method: "PATCH", body: { messages: { [kind]: next } } })
      const v = next ?? suggested
      setText(v)
      setSaved(v)
      toast.success(next === null ? "رجعنا للرسالة المقترحة" : "التعديل اتحفظ")
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-1.5">
      <Textarea aria-label={label} rows={kind === "email" ? 5 : 4} value={text} onChange={(e) => setText(e.target.value)} className="bg-card text-sm leading-6" />
      <div className="flex flex-wrap items-center gap-1.5">
        <CopyButton value={text} label={`انسخ ${label}`} />
        {kind === "whatsapp" && waPhone && whatsappHref(waPhone, text) ? (
          <Button asChild size="sm">
            <a href={whatsappHref(waPhone, text)!} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden /> ابعتها واتساب
            </a>
          </Button>
        ) : null}
        {dirty ? (
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void save(text.trim() || null)}>
            احفظ التعديل
          </Button>
        ) : null}
        {saved !== suggested ? (
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void save(null)}>
            رجّع المقترح
          </Button>
        ) : null}
      </div>
    </div>
  )
}

/** "Why this business / opportunity / how to approach / evidence" for one lead. */
/** Static message box with copy (read-only renders, e.g. marketing demos). */
function MessageStatic({ value, label }: { value: string; label: string }) {
  return (
    <div className="space-y-1.5">
      <p className="whitespace-pre-line rounded-md border border-input bg-card px-3 py-2 text-sm leading-6">{value}</p>
      <CopyButton value={value} label={`انسخ ${label}`} />
    </div>
  )
}

export function InsightSections({ row, insight, readOnly = false }: { row: ResultRow; insight: InsightView; readOnly?: boolean }) {
  const observed = insight.evidence.filter((e) => e.evidenceType === "OBSERVED")
  const inferred = insight.evidence.filter((e) => e.evidenceType === "INDUSTRY_INFERENCE")
  return (
    <div className="divide-y divide-border">
      {insight.isMock ? (
        <p className="my-3 rounded-lg bg-warning-soft px-3 py-2 text-meta text-warning-ink">رسالة تجريبية على بيانات تجريبية — مش مبنية على عميل حقيقي.</p>
      ) : null}
      <Section icon={<Target />} hue="magenta" title="ليه العميل ده؟">
        <p>{insight.relevanceReason}</p>
      </Section>
      <Section icon={<Lightbulb />} hue="amber" title="فرصة البيع المقترحة">
        <p>{insight.opportunityAngle}</p>
        <p className="text-xs text-muted-foreground">
          الخدمة المقترحة: <span className="font-medium text-foreground">{insight.suggestedService}</span>
        </p>
      </Section>
      <Section icon={<MessageCircle />} hue="emerald" title="تبدأ الكلام إزاي">
        <p className="text-muted-foreground">{insight.conversationAngle}</p>
        {readOnly ? (
          <MessageStatic value={insight.whatsappMessage} label="رسالة واتساب" />
        ) : (
          <MessageEditor resultId={row.resultId} kind="whatsapp" value={insight.whatsappMessage} suggested={insight.whatsappSuggested} label="رسالة واتساب" waPhone={row.isDemo ? null : leadContact(row).phone} />
        )}
        {insight.emailOpening ? (
          <div className="pt-2">
            <p className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail className="size-4" aria-hidden /> إيميل{insight.emailSubject ? ` — الموضوع: ${insight.emailSubject}` : ""}
            </p>
            {readOnly ? (
              <MessageStatic value={insight.emailOpening} label="بداية الإيميل" />
            ) : (
              <MessageEditor resultId={row.resultId} kind="email" value={insight.emailOpening} suggested={insight.emailSuggested ?? insight.emailOpening} label="بداية الإيميل" />
            )}
          </div>
        ) : null}
      </Section>
      <Section icon={<Eye />} hue="blue" title="الأدلة">
        {observed.length ? (
          <div>
            <p className="mb-1 text-xs font-medium text-foreground">معلومات ملحوظة</p>
            <ul className="space-y-1">
              {observed.map((e, i) => (
                <li key={i} className="flex items-start gap-2">
                  <StatusPill label="ملحوظ" tone="success" className="mt-0.5 shrink-0" />
                  <span className="min-w-0">
                    {e.claim}
                    {e.sourceUrl ? (
                      <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className={cn("ms-1 inline-flex items-center gap-0.5 rounded-sm text-xs text-primary hover:underline", focusRing)}>
                        المصدر <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : (
                      <span className="ms-1 text-xs text-muted-foreground">({row.source})</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {inferred.length ? (
          <div>
            <p className="mb-1 text-xs font-medium text-foreground">استنتاج من طبيعة النشاط</p>
            <ul className="space-y-1">
              {inferred.map((e, i) => (
                <li key={i} className="flex items-start gap-2">
                  <StatusPill label="استنتاج" tone="neutral" className="mt-0.5 shrink-0" />
                  <span className="min-w-0">{e.claim}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {insight.limitations.length || insight.insufficientEvidence ? (
          <div className="rounded-lg border border-border bg-muted p-3 text-meta text-muted-foreground">
            <p className="mb-1 flex items-center gap-1 font-medium text-foreground">
              <Info className="size-4" aria-hidden /> حدود التحليل
            </p>
            {insight.insufficientEvidence ? <p>المعلومات المتاحة عن العميل ده قليلة، فالاقتراح على مستوى النشاط بشكل عام.</p> : null}
            {insight.limitations.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">
          ده اقتراح مساعد بالذكاء الاصطناعي، مش معلومة مؤكدة عن احتياج العميل. راجعه قبل ما تبعت.
        </p>
      </Section>
    </div>
  )
}
