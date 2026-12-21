"use client"

import { useState, type FormEvent } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { api, ApiError } from "@/lib/client/api"
import { ErrorState } from "@/components/app/ui-states"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"

type Topic = "GENERAL" | "SUPPORT" | "OPT_OUT" | "PRIVACY" | "PAYMENT_DISPUTE" | "LEAD_REPLACEMENT"

const TOPICS: { value: Topic; label: string }[] = [
  { value: "GENERAL", label: "استفسار عام" },
  { value: "SUPPORT", label: "دعم فني / مشكلة في حسابي" },
  { value: "PAYMENT_DISPUTE", label: "مشكلة في الدفع" },
  { value: "LEAD_REPLACEMENT", label: "استبدال رقم مش شغال" },
  { value: "PRIVACY", label: "خصوصية وبياناتي الشخصية" },
  { value: "OPT_OUT", label: "طلب إزالة بيانات نشاط تجاري (Opt-out)" },
]

const VALID_TOPICS = new Set<string>(TOPICS.map((t) => t.value))

export function ContactForm({ initialTopic }: { initialTopic?: string }) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [topic, setTopic] = useState<Topic>(initialTopic && VALID_TOPICS.has(initialTopic) ? (initialTopic as Topic) : "GENERAL")
  const [message, setMessage] = useState("")
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (name.trim().length < 2) return setError("اكتب اسمك (حرفين على الأقل).")
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("اكتب إيميل صحيح علشان نقدر نرد عليك.")
    if (message.trim().length < 5) return setError("اكتب رسالتك بتفاصيل أكتر شوية.")
    setStatus("sending")
    try {
      await api("/api/contact", { body: { name: name.trim(), email: email.trim(), topic, message: message.trim() } })
      setStatus("sent")
      toast.success("رسالتك وصلت. هنرد عليك على الإيميل.")
    } catch (err) {
      setStatus("idle")
      const msg =
        err instanceof ApiError
          ? err.code === "RATE_LIMITED"
            ? "بعت رسايل كتير في وقت قصير. جرّب تاني بعد شوية."
            : err.message
          : "مش قادرين نوصل للسيرفر دلوقتي. اتأكد من الإنترنت وجرّب تاني."
      setError(msg)
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="card-sheen self-start rounded-xl border border-white/[0.07] bg-card p-6 text-foreground sm:p-8">
        <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-[0.625rem] bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/25">
          <CheckCircle2 className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-xl font-bold tracking-tight">رسالتك وصلت</h2>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          {topic === "OPT_OUT"
            ? "هنراجع طلب الإزالة ونتأكد من بيانات النشاط، وممكن نتواصل معاك على الإيميل لو محتاجين نتأكد إنك صاحب النشاط أو مفوّض عنه. بعد التأكيد النشاط بيتضاف لقائمة الحظر علشان مايظهرش في نتائج جديدة."
            : "هنرد عليك على الإيميل اللي كتبته في أقرب وقت. الرد بيتم يدويًا من فريقنا."}
        </p>
        <button
          type="button"
          onClick={() => {
            setStatus("idle")
            setMessage("")
          }}
          className="mt-5 inline-flex h-9 items-center rounded-md border border-input bg-card px-4 text-sm font-medium shadow-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
        >
          ابعت رسالة تانية
        </button>
      </div>
    )
  }

  const optOut = topic === "OPT_OUT"

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="border-gradient self-start overflow-hidden rounded-xl bg-card shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_1px_2px_rgba(0,0,0,0.4),0_32px_64px_-28px_rgba(0,0,0,0.8),0_0_80px_-40px_rgba(59,103,214,0.45)]"
      aria-labelledby="contact-form-title"
      aria-describedby={error ? "contact-error" : undefined}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <h2 id="contact-form-title" className="text-base font-semibold text-foreground">
          ابعتلنا رسالة
        </h2>
        <span className="text-xs text-muted-foreground">كل الحقول مطلوبة</span>
      </div>
      <div className="space-y-4 p-5 sm:p-6">
      <div className="space-y-2">
        <Label htmlFor="c-name">الاسم</Label>
        <Input id="c-name" name="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="c-email">الإيميل</Label>
        <Input
          id="c-email"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          maxLength={160}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="text-left"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="c-topic">الموضوع</Label>
        <select
          id="c-topic"
          name="topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value as Topic)}
          className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground hover:border-[#3A4E80] focus-visible:border-focus [&>option]:bg-popover [&>option]:text-foreground focus-visible:outline-none focus-visible:ring-[0.1875rem] focus-visible:ring-focus/20"
        >
          {TOPICS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      {optOut ? (
        <p id="optout-hint" className="rounded-md border border-border bg-cream px-3 py-2 text-[0.8125rem] leading-6 text-foreground/85">
          اكتب اسم النشاط بالظبط، والعنوان أو المنطقة، ورقم التليفون أو الموقع اللي ظاهر، وصفتك (صاحب النشاط أو مفوّض عنه). ده بيساعدنا
          نلاقي السجل ونشيله بسرعة.
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="c-message">الرسالة</Label>
        <Textarea
          id="c-message"
          name="message"
          required
          minLength={5}
          maxLength={4000}
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-describedby={optOut ? "optout-hint" : undefined}
        />
        <p className="text-xs text-muted-foreground">{message.length} / 4000</p>
      </div>
      {error ? (
        <div id="contact-error">
          <ErrorState message={error} />
        </div>
      ) : null}
      <Button type="submit" size="xl" disabled={status === "sending"} className="w-full shadow-[0_10px_28px_-12px_rgba(59,103,214,0.85)] sm:w-auto">
        {status === "sending" ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : null}
        {status === "sending" ? "بنبعت..." : "ابعت الرسالة"}
      </Button>
      </div>
    </form>
  )
}
