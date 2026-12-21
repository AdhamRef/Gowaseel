"use client"

import { useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { hasDraftFlag, postSignupPath, rememberTermsConsent } from "@/lib/client/campaign-draft"
import { AUTH } from "@/content/copy"
import { DraftSummary, useCampaignDraft } from "./draft-summary"
import { AuthAlert, AuthCard, AuthDivider, AuthFootnote, AuthHeading, GoogleIcon } from "./auth-layout"

/** 0–3 rough strength score, only used for the hint bar. */
function strength(pw: string) {
  if (pw.length < 8) return pw.length ? 1 : 0
  let s = 1
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) s++
  if (pw.length >= 12 || /[^A-Za-z0-9]/.test(pw)) s++
  return s
}

/**
 * Account creation only (name, email, password). Business visitors answered
 * the campaign questions on /start before signing up, so they continue at
 * /start/continue (draft applied, never asked again); everyone else starts
 * the guided campaign on /start. Individuals arrive with callbackUrl=/onboarding.
 */
export function SignUpCard({ googleEnabled, callbackUrl }: { googleEnabled: boolean; callbackUrl: string }) {
  const router = useRouter()
  const [form, setForm] = useState({ name: "", email: "", password: "" })
  const [accept, setAccept] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const consentRef = useRef<HTMLInputElement>(null)
  const draft = useCampaignDraft()

  // One consent for both paths: the same box gates email AND Google sign-up.
  function google() {
    if (!accept) {
      setError(AUTH.consentRequired)
      consentRef.current?.focus()
      return
    }
    rememberTermsConsent()
    void signIn("google", { callbackUrl: postSignupPath(callbackUrl, hasDraftFlag()) })
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const score = strength(form.password)

  function validate(): string | null {
    if (form.name.trim().length < 2) return "اكتب اسمك (حرفين على الأقل)."
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return "الإيميل مش صحيح."
    if (form.password.length < 8) return "كلمة السر لازم تكون 8 حروف على الأقل."
    if (!accept) return AUTH.consentRequired
    return null
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const v = validate()
    if (v) {
      setError(v)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name.trim(), email: form.email.trim(), password: form.password, acceptTerms: true }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : data.error?.message ?? "تعذر إنشاء الحساب. جرّب تاني.")
        setLoading(false)
        return
      }
      const login = await signIn("credentials", { email: form.email.trim(), password: form.password, redirect: false })
      if (!login || login.error) {
        router.replace("/auth/signin?registered=1")
        return
      }
      router.replace(postSignupPath(callbackUrl, hasDraftFlag()))
      router.refresh()
    } catch {
      setError("حصلت مشكلة في الاتصال. جرّب تاني.")
      setLoading(false)
    }
  }

  return (
    <>
    <AuthCard>
      <AuthHeading title={draft ? AUTH.signupTitleWithDraft : AUTH.signupTitle} description={AUTH.signupLead} />
      {draft ? <DraftSummary draft={draft} mode="signup" /> : null}

      {error ? <AuthAlert>{error}</AuthAlert> : null}

      <label className="mb-4 flex cursor-pointer items-start gap-2 text-[0.8125rem] leading-6 text-muted-foreground">
        <input
          ref={consentRef}
          type="checkbox"
          checked={accept}
          onChange={(e) => {
            setAccept(e.target.checked)
            if (e.target.checked && error === AUTH.consentRequired) setError(null)
          }}
          className="mt-1 h-4 w-4 shrink-0 rounded accent-cta"
        />
        <span>
          {AUTH.consentLabel}{" "}
          <Link href="/terms" target="_blank" className="text-link underline-offset-2 hover:underline">الشروط</Link>
          {" "}و{" "}
          <Link href="/privacy" target="_blank" className="text-link underline-offset-2 hover:underline">سياسة الخصوصية</Link>
          {" "}و{" "}
          <Link href="/acceptable-use" target="_blank" className="text-link underline-offset-2 hover:underline">الاستخدام المقبول</Link>
        </span>
      </label>

      {googleEnabled ? (
        <>
          <Button type="button" variant="outline" size="lg" className="h-10 w-full" onClick={google}>
            <GoogleIcon />
            {AUTH.google}
          </Button>
          <AuthDivider />
        </>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-[0.8125rem]">الاسم</Label>
          <Input id="name" autoComplete="name" autoFocus required value={form.name} onChange={set("name")} placeholder="اسمك بالكامل" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-[0.8125rem]">الإيميل</Label>
          <Input id="email" type="email" dir="ltr" autoComplete="email" required value={form.email} onChange={set("email")} className="text-left" placeholder="you@example.com" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-[0.8125rem]">كلمة السر</Label>
          <div className="relative">
            <Input id="password" type={showPassword ? "text" : "password"} dir="ltr" autoComplete="new-password" required value={form.password} onChange={set("password")} className="pl-9 text-left" aria-describedby="pw-hint" />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "اخفي كلمة السر" : "اظهر كلمة السر"}
              className="absolute left-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-focus"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <div aria-hidden className="flex flex-1 gap-1">
              {[1, 2, 3].map((i) => (
                <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", score >= i ? (score === 1 ? "bg-amber-400" : score === 2 ? "bg-emerald-400" : "bg-emerald-500") : "bg-white/10")} />
              ))}
            </div>
            <p id="pw-hint" className="text-xs text-muted-foreground">
              {form.password.length === 0 ? "8 حروف على الأقل" : form.password.length < 8 ? `فاضل ${8 - form.password.length}` : score === 3 ? "قوية" : "كويسة"}
            </p>
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full shadow-[0_10px_28px_-12px_rgba(59,103,214,0.85)]" disabled={loading}>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {loading ? AUTH.creating : draft ? AUTH.submit : AUTH.submitNoDraft}
        </Button>
      </form>

    </AuthCard>
    <AuthFootnote>
      عندك حساب؟{" "}
      <Link href={`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`}>سجّل دخول</Link>
    </AuthFootnote>
    </>
  )
}
