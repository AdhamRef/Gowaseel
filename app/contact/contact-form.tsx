"use client"

import { useState, type FormEvent } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { api, ApiError } from "@/lib/client/api"
import { ErrorState } from "@/components/app/ui-states"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
      <div role="status" className="self-start rounded-3xl border bg-card p-6 text-foreground shadow-card sm:p-8">
        <span aria-hidden className="flex size-10 items-center justify-center rounded-lg bg-success-soft text-success">
          <CheckCircle2 className="size-5" />
        </span>
        <h2 className="mt-4 font-display text-h3 font-bold">رسالتك وصلت</h2>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          {topic === "OPT_OUT"
            ? "هنراجع طلب الإزالة ونتأكد من بيانات النشاط، وممكن نتواصل معاك على الإيميل لو محتاجين نتأكد إنك صاحب النشاط أو مفوّض عنه. بعد التأكيد النشاط بيتضاف لقائمة الحظر علشان مايظهرش في نتائج جديدة."
            : "هنرد عليك على الإيميل اللي كتبته في أقرب وقت. والرد بيكون من شخص حقيقي، مش رد آلي."}
        </p>
        <button
          type="button"
          onClick={() => {
            setStatus("idle")
            setMessage("")
          }}
          className="mt-5 inline-flex h-11 items-center rounded-lg border border-border-strong bg-card px-4 text-sm font-semibold shadow-xs hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
      className="self-start overflow-hidden rounded-3xl border bg-card shadow-raised"
      aria-labelledby="contact-form-title"
      aria-describedby={error ? "contact-error" : undefined}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <h2 id="contact-form-title" className="font-display text-h3 font-bold text-foreground">
          ابعتلنا رسالة
        </h2>
        <span className="text-xs text-muted-foreground">كل الحقول مطلوبة</span>
      </div>
      <div className="space-y-4 p-5 sm:p-6">
      <div className="space-y-2">
        <Label htmlFor="c-name">الاسم</Label>
        <Input fieldSize="lg" id="c-name" name="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="c-email">الإيميل</Label>
        <Input
          fieldSize="lg"
          id="c-email"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          maxLength={160}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="text-start"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="c-topic">الموضوع</Label>
        <Select name="topic" value={topic} onValueChange={(v) => setTopic(v as Topic)}>
          <SelectTrigger id="c-topic" size="lg" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TOPICS.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {optOut ? (
        <p id="optout-hint" className="rounded-md border-s-4 border-primary bg-accent px-3 py-2 text-meta text-accent-foreground">
          اكتب اسم النشاط بالظبط، والعنوان أو المنطقة، ورقم التليفون أو الموقع اللي ظاهر، وصفتك (صاحب النشاط أو مفوّض عنه). ده بيساعدنا
          نلاقي السجل ونشيله بسرعة.
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="c-message">الرسالة</Label>
        <Textarea
          fieldSize="lg"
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
      <Button type="submit" size="xl" disabled={status === "sending"} className="w-full sm:w-auto">
        {status === "sending" ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> : null}
        {status === "sending" ? "بنبعت..." : "ابعت الرسالة"}
      </Button>
      </div>
    </form>
  )
}
