"use client"

import { useRef, useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { Ban, MessageSquare, ShieldCheck, ShieldOff } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatDate } from "@/lib/client/format"
import { DataTable, EmptyState, ErrorState, LoadingRows, Page, PageHeader, Panel, StatusPill } from "@/components/kit"
import { SegmentedTabs } from "@/components/kit/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ConfirmDialog, errorMessage, Field, useBusy } from "@/components/admin-app/shared"
import { cn } from "@/lib/utils"
import { CONTACT_TOPIC_LABELS, SUPPRESSION_KIND_LABELS, SUPPRESSION_KINDS, type SuppressionKind } from "@/components/admin-app/labels"

interface SuppressionEntry {
  id: string
  kind: string
  value: string
  reason: string | null
  source: string
  requesterContact: string | null
  createdAt: string
}

interface ContactMessage {
  id: string
  name: string
  email: string
  topic: string
  message: string
  status: string
  priority?: boolean | null
  createdAt: string
}

function validateValue(kind: SuppressionKind, v: string): string | null {
  const s = v.trim()
  if (s.length < 3 || s.length > 200) return "القيمة لازم تكون من ٣ لـ ٢٠٠ حرف."
  if (kind === "EMAIL" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return "اكتب إيميل صحيح."
  if (kind === "PHONE" && !/^[+\d][\d\s-]{5,}$/.test(s)) return "اكتب رقم تليفون صحيح (أرقام بس)."
  if (kind === "DOMAIN" && !/^(https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(s)) return "اكتب دومين صحيح زي example.com."
  return null
}

export default function AdminPrivacyPage() {
  const supp = useSWR<{ entries: SuppressionEntry[]; optOutRequests: ContactMessage[] }>("/api/admin/suppressions", fetcher)
  const [contactStatus, setContactStatus] = useState<"OPEN" | "RESOLVED">("OPEN")
  const contacts = useSWR<{ items: ContactMessage[] }>(`/api/admin/contact?status=${contactStatus}`, fetcher)
  const { busy, run } = useBusy()

  const [kind, setKind] = useState<SuppressionKind>("PHONE")
  const [value, setValue] = useState("")
  const [reason, setReason] = useState("")
  const [linkedMsg, setLinkedMsg] = useState<ContactMessage | null>(null)
  const [valueError, setValueError] = useState<string | null>(null)
  const [confirmAdd, setConfirmAdd] = useState(false)
  const valueRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLDivElement>(null)

  function prefill(m: ContactMessage) {
    setLinkedMsg(m)
    setReason(`طلب إزالة من ${m.name} (${m.email})`)
    const phone = m.message.match(/(\+?2?01[0-9]{9})/)
    const email = m.message.match(/[^\s@]+@[^\s@]+\.[^\s@]+/)
    if (phone) {
      setKind("PHONE")
      setValue(phone[1])
    } else if (email) {
      setKind("EMAIL")
      setValue(email[0])
    } else setValue("")
    setValueError(null)
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    setTimeout(() => valueRef.current?.focus(), 300)
  }

  async function addSuppression() {
    await run(async () => {
      try {
        await api("/api/admin/suppressions", {
          method: "POST",
          body: { kind, value: value.trim(), ...(reason.trim() ? { reason: reason.trim() } : {}), ...(linkedMsg ? { contactMessageId: linkedMsg.id } : {}) },
        })
        toast.success("اتضافت للقائمة السوداء — النشاط ده مش هيتسلّم لأي حد تاني")
        setConfirmAdd(false)
        setValue("")
        setReason("")
        setLinkedMsg(null)
        await Promise.all([supp.mutate(), contacts.mutate()])
      } catch (e) {
        setConfirmAdd(false)
        toast.error(errorMessage(e))
      }
    })
  }

  async function setMessageStatus(m: ContactMessage, status: "OPEN" | "RESOLVED") {
    await run(async () => {
      try {
        await api("/api/admin/contact", { method: "PATCH", body: { id: m.id, status } })
        toast.success(status === "RESOLVED" ? "اتعلّمت إنها اتحلّت" : "اتفتحت تاني")
        if (linkedMsg?.id === m.id) setLinkedMsg(null)
        await Promise.all([supp.mutate(), contacts.mutate()])
      } catch (e) {
        toast.error(errorMessage(e))
      }
    })
  }

  return (
    <Page>
      <PageHeader title="الخصوصية والإزالة" icon={<ShieldCheck />} hue="teal" description="طلبات الإزالة لازم تتنفذ بسرعة. أي قيمة في القائمة دي بتمنع تسليم النشاط المطابق لأي مستخدم." />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <Panel
            title="طلبات إزالة وخصوصية مفتوحة"
            actions={supp.data ? <StatusPill label={String(supp.data.optOutRequests.length)} tone={supp.data.optOutRequests.length ? "warning" : "neutral"} /> : null}
            padded={!supp.data || !!supp.error}
            className={supp.data?.optOutRequests.length ? "border-gradient border-transparent" : undefined}
          >
            {supp.error ? (
              <ErrorState message={errorMessage(supp.error)} onRetry={() => supp.mutate()} />
            ) : !supp.data ? (
              <LoadingRows rows={2} />
            ) : supp.data.optOutRequests.length === 0 ? (
              <EmptyState icon={<ShieldCheck />} title="مفيش طلبات إزالة مفتوحة" description="أي طلب إزالة أو خصوصية من صفحة التواصل هيظهر هنا." />
            ) : (
              <ul className="divide-y divide-border">
                {supp.data.optOutRequests.map((m) => (
                  <li key={m.id} className={cn("border-r-2 px-4 py-3", linkedMsg?.id === m.id ? "border-r-focus bg-[#EEF2FA]" : "border-r-transparent")}>
                    <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
                      <StatusPill label={CONTACT_TOPIC_LABELS[m.topic] ?? m.topic} tone="warning" />
                      <span className="font-medium text-foreground">{m.name}</span>
                      <span className="text-xs text-muted-foreground" dir="ltr">
                        {m.email}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatDate(m.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[0.8125rem] leading-6 text-foreground">{m.message}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Button size="sm" onClick={() => prefill(m)} disabled={busy}>
                        <ShieldOff aria-hidden /> نفّذ الإزالة
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => void setMessageStatus(m, "RESOLVED")} disabled={busy}>
                        اتحلّت
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="رسائل التواصل"
            actions={
              <SegmentedTabs
                label="حالة الرسائل"
                value={contactStatus}
                onChange={setContactStatus}
                options={[
                  { value: "OPEN", label: "مفتوحة" },
                  { value: "RESOLVED", label: "اتحلّت" },
                ]}
              />
            }
            padded={!contacts.data || !!contacts.error}
          >
            {contacts.error ? (
              <ErrorState message={errorMessage(contacts.error)} onRetry={() => contacts.mutate()} />
            ) : !contacts.data ? (
              <LoadingRows rows={3} />
            ) : contacts.data.items.length === 0 ? (
              <EmptyState
                icon={<MessageSquare />}
                title={contactStatus === "OPEN" ? "مفيش رسائل مفتوحة" : "مفيش رسائل اتحلّت"}
                action={
                  contactStatus === "OPEN" ? (
                    <Button variant="outline" onClick={() => setContactStatus("RESOLVED")}>
                      اعرض اللي اتحلّت
                    </Button>
                  ) : (
                    <Button variant="outline" onClick={() => setContactStatus("OPEN")}>
                      اعرض المفتوحة
                    </Button>
                  )
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {contacts.data.items.map((m) => (
                  <li key={m.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
                        <StatusPill label={CONTACT_TOPIC_LABELS[m.topic] ?? m.topic} tone={m.topic === "OPT_OUT" || m.topic === "PRIVACY" ? "warning" : m.topic === "PAYMENT_DISPUTE" ? "danger" : "neutral"} />
                        {m.priority ? <StatusPill label="دعم بأولوية" tone="brand" /> : null}
                        <span className="font-medium text-foreground">{m.name}</span>
                        <span className="text-xs text-muted-foreground" dir="ltr">
                          {m.email}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatDate(m.createdAt)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-[0.8125rem] leading-6 text-foreground">{m.message}</p>
                    </div>
                    <Button size="sm" variant="outline" className="shrink-0" disabled={busy} onClick={() => void setMessageStatus(m, m.status === "OPEN" ? "RESOLVED" : "OPEN")}>
                      {m.status === "OPEN" ? "علّمها اتحلّت" : "افتحها تاني"}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="القائمة السوداء الحالية" description="آخر ٢٠٠ قيمة." padded={!supp.data || supp.data.entries.length > 0}>
            {supp.error ? null : !supp.data ? (
              <LoadingRows rows={3} />
            ) : supp.data.entries.length === 0 ? (
              <EmptyState icon={<Ban />} title="القائمة السوداء فاضية" description="ضيف قيمة من النموذج — أو نفّذ طلب إزالة مفتوح." />
            ) : (
              <DataTable className="-mb-4" caption="القائمة السوداء الحالية" head={["النوع", "القيمة", "المصدر", "السبب", "التاريخ"]}>
                {supp.data.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="text-foreground">{SUPPRESSION_KIND_LABELS[e.kind as SuppressionKind] ?? e.kind}</td>
                    <td className="font-mono text-xs">
                      <span dir="ltr">{e.value}</span>
                    </td>
                    <td>
                      <StatusPill label={e.source === "OPT_OUT_REQUEST" ? "طلب إزالة" : "الإدارة"} tone={e.source === "OPT_OUT_REQUEST" ? "warning" : "neutral"} />
                    </td>
                    <td className="max-w-xs text-xs text-muted-foreground">{e.reason ?? "—"}</td>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(e.createdAt)}</td>
                  </tr>
                ))}
              </DataTable>
            )}
          </Panel>
        </div>

        <div ref={formRef} className="lg:sticky lg:top-16">
          <Panel className="card-sheen" title="إضافة للقائمة السوداء (Suppression)" description={linkedMsg ? `مرتبطة بطلب ${linkedMsg.name} — الطلب هيتقفل تلقائي بعد الإضافة.` : "إضافة يدوية من الإدارة."}>
            <form
              className="space-y-3.5"
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                const err = validateValue(kind, value)
                setValueError(err)
                if (!err) setConfirmAdd(true)
              }}
            >
              <Field label="النوع" required>
                {({ id }) => (
                  <Select value={kind} onValueChange={(v) => setKind(v as SuppressionKind)}>
                    <SelectTrigger id={id} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPRESSION_KINDS.map((k) => (
                        <SelectItem key={k} value={k}>
                          {SUPPRESSION_KIND_LABELS[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </Field>
              <Field label="القيمة" required error={valueError}>
                {({ id, describedBy, invalid }) => (
                  <Input ref={valueRef} id={id} dir="ltr" maxLength={200} value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={invalid} aria-describedby={describedBy} className="font-mono text-xs" />
                )}
              </Field>
              <Field label="السبب (اختياري)">
                {({ id }) => <Textarea id={id} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}
              </Field>
              <div className="flex flex-wrap gap-2 border-t border-border pt-3.5">
                <Button type="submit" disabled={busy}>
                  إضافة
                </Button>
                {linkedMsg ? (
                  <Button type="button" variant="outline" onClick={() => setLinkedMsg(null)}>
                    فك الربط بالطلب
                  </Button>
                ) : null}
              </div>
            </form>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={confirmAdd}
        onOpenChange={setConfirmAdd}
        busy={busy}
        destructive
        title="تأكيد الإضافة للقائمة السوداء"
        description={
          <div className="space-y-1">
            <p>
              هتضيف {SUPPRESSION_KIND_LABELS[kind]}: <span dir="ltr" className="font-mono">{value.trim()}</span>
            </p>
            <p>كل الأنشطة المطابقة هتتعلّم «مستبعدة» ومش هتتسلّم لأي مستخدم تاني.</p>
          </div>
        }
        confirmLabel="أيوه، أضف"
        onConfirm={() => void addSuppression()}
      />
    </Page>
  )
}
