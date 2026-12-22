"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { AlertCircle, ArrowLeft, Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FIELD_ERROR, FIELD_HELP, FIELD_LABEL, FIELD_OPTIONAL } from "@/components/ui/field"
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
 * Light client check for an Egyptian mobile (010/011/012/015), any format incl.
 * Arabic-Indic digits, +20 and 0020. The server (lib/whatsapp normalizeEgyptMobile)
 * is the authority; this only saves a round trip.
 */
export function looksLikeEgyptMobile(raw: string): boolean {
  const s = raw.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[^\d+]/g, "")
  return /^(?:\+20|0020|20)?0?1[0125]\d{8}$/.test(s)
}

type FieldKey = "name" | "email" | "password" | "phone"
type Errors = Partial<Record<FieldKey, string>>

function validate(form: Record<FieldKey, string>): Errors {
  const e: Errors = {}
  if (form.name.trim().length < 2) e.name = AUTH.errors.name
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = AUTH.errors.email
  if (form.password.length < 8) e.password = AUTH.errors.password
  if (form.phone.trim() && !looksLikeEgyptMobile(form.phone)) e.phone = AUTH.whatsappInvalid
  return e
}

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null
  return (
    <p id={id} role="alert" className={FIELD_ERROR}>
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {children}
    </p>
  )
}

/** Clickwrap: the terms the button accepts, right under it. */
export function TermsLine({ lead, className }: { lead: string; className?: string }) {
  const a = "font-medium text-primary underline underline-offset-4 decoration-primary/40 hover:decoration-primary"
  return (
    <p className={cn("text-meta text-muted-foreground", className)}>
      {lead}{" "}
      <Link href="/terms" target="_blank" className={a}>{AUTH.terms}</Link>
      {"، "}
      <Link href="/privacy" target="_blank" className={a}>{AUTH.privacy}</Link>
      {" و"}
      <Link href="/acceptable-use" target="_blank" className={a}>{AUTH.acceptableUse}</Link>.
    </p>
  )
}

/**
 * Account creation (WP3). Order: Google (if enabled) → name, email, password,
 * optional WhatsApp → «احفظ خطتي واعمل حسابي» → the terms line. Every field is
 * 48px / 16px. Errors show inline under the field (validate on submit, then live).
 * Business visitors continue at /start/continue (draft applied, never asked again).
 */
export function SignUpCard({ googleEnabled, callbackUrl, trialSize = 0 }: { googleEnabled: boolean; callbackUrl: string; trialSize?: number }) {
  const router = useRouter()
  const [form, setForm] = useState<Record<FieldKey, string>>({ name: "", email: "", password: "", phone: "" })
  const [errors, setErrors] = useState<Errors>({})
  const [tried, setTried] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const refs = { name: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null), phone: useRef<HTMLInputElement>(null) }
  const draft = useCampaignDraft()

  // Continuing with Google accepts the same terms (line under the button).
  function google() {
    rememberTermsConsent()
    void signIn("google", { callbackUrl: postSignupPath(callbackUrl, hasDraftFlag()) })
  }
  const set = (k: FieldKey) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = { ...form, [k]: e.target.value }
    setForm(next)
    if (tried) setErrors(validate(next))
  }
  const score = strength(form.password)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    setTried(true)
    const v = validate(form)
    setErrors(v)
    const first = (["name", "email", "password", "phone"] as const).find((k) => v[k])
    if (first) {
      refs[first].current?.focus()
      return
    }
    setLoading(true)
    setError(null)
    const phone = form.phone.trim()
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // A number typed under «لتنبيهات الدفع والحملة بس» is the opt-in for exactly that.
        body: JSON.stringify({ name: form.name.trim(), email: form.email.trim(), password: form.password, acceptTerms: true, ...(phone ? { phone, whatsappOptIn: true } : {}) }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg: string = typeof data.error === "string" ? data.error : (data.error?.message ?? AUTH.errors.failed)
        if (data.error?.details?.field === "phone") {
          setErrors((x) => ({ ...x, phone: msg }))
          refs.phone.current?.focus()
        } else setError(msg)
        setLoading(false)
        return
      }
      rememberTermsConsent()
      const login = await signIn("credentials", { email: form.email.trim(), password: form.password, redirect: false })
      if (!login || login.error) {
        router.replace("/auth/signin?registered=1")
        return
      }
      router.replace(postSignupPath(callbackUrl, hasDraftFlag()))
      router.refresh()
    } catch {
      setError(AUTH.errors.network)
      setLoading(false)
    }
  }

  const label = (k: FieldKey, text: ReactNode) => (
    <label htmlFor={`su-${k}`} className={FIELD_LABEL}>
      {text}
    </label>
  )
  const describe = (k: FieldKey, hint?: string) => [errors[k] ? `su-${k}-err` : null, hint].filter(Boolean).join(" ") || undefined

  return (
    <>
      <AuthCard>
        <AuthHeading title={draft ? AUTH.signupTitleWithDraft : AUTH.signupTitle} description={AUTH.signupLead(trialSize)} />
        {draft ? <DraftSummary draft={draft} mode="signup" /> : null}

        {error ? <AuthAlert>{error}</AuthAlert> : null}

        {googleEnabled ? (
          <>
            <Button type="button" variant="outline" size="lg" block onClick={google} data-cta="signup-google">
              <GoogleIcon />
              {AUTH.google}
            </Button>
            <TermsLine lead={AUTH.termsGoogleLine} className="mt-2 text-center" />
            <AuthDivider />
          </>
        ) : null}

        <form onSubmit={onSubmit} className="space-y-5" noValidate aria-busy={loading || undefined}>
          <div>
            {label("name", AUTH.nameLabel)}
            <Input ref={refs.name} fieldSize="lg" id="su-name" autoComplete="name" required value={form.name} onChange={set("name")} placeholder={AUTH.namePlaceholder} aria-invalid={!!errors.name || undefined} aria-describedby={describe("name")} />
            <FieldError id="su-name-err">{errors.name}</FieldError>
          </div>

          <div>
            {label("email", AUTH.emailLabel)}
            <Input ref={refs.email} fieldSize="lg" id="su-email" type="email" dir="ltr" inputMode="email" autoComplete="email" required value={form.email} onChange={set("email")} className="text-start" placeholder="you@example.com" aria-invalid={!!errors.email || undefined} aria-describedby={describe("email")} />
            <FieldError id="su-email-err">{errors.email}</FieldError>
          </div>

          <div>
            {label("password", AUTH.passwordLabel)}
            <div className="relative">
              <Input ref={refs.password} fieldSize="lg" id="su-password" type={showPassword ? "text" : "password"} dir="ltr" autoComplete="new-password" required value={form.password} onChange={set("password")} className="pe-12 text-start" aria-invalid={!!errors.password || undefined} aria-describedby={describe("password", "pw-hint")} />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? AUTH.hidePassword : AUTH.showPassword}
                className="absolute end-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div aria-hidden className="flex flex-1 gap-1">
                {[1, 2, 3].map((i) => (
                  <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-[var(--dur-1)]", score >= i ? (score === 1 ? "bg-warning" : "bg-success") : "bg-muted")} />
                ))}
              </div>
              <p id="pw-hint" className="text-meta text-muted-foreground">
                {form.password.length === 0 ? AUTH.passwordHint : form.password.length < 8 ? AUTH.passwordLeft(8 - form.password.length) : score === 3 ? AUTH.passwordStrong : AUTH.passwordOk}
              </p>
            </div>
            <FieldError id="su-password-err">{errors.password}</FieldError>
          </div>

          <div>
            {label(
              "phone",
              <>
                {AUTH.whatsappLabel} <span className={FIELD_OPTIONAL}>{AUTH.whatsappOptional}</span>
              </>,
            )}
            <div dir="ltr" className="flex">
              <span aria-hidden className="num inline-flex h-12 shrink-0 items-center rounded-s-lg border border-e-0 border-input bg-muted px-3 text-base font-medium text-muted-foreground">
                +20
              </span>
              <Input
                ref={refs.phone}
                fieldSize="lg"
                id="su-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={form.phone}
                onChange={set("phone")}
                placeholder="010 1234 5678"
                className="num rounded-s-none text-start"
                aria-invalid={!!errors.phone || undefined}
                aria-describedby={describe("phone", "su-phone-hint")}
              />
            </div>
            <p id="su-phone-hint" className={FIELD_HELP}>
              {AUTH.whatsappHint}
            </p>
            <FieldError id="su-phone-err">{errors.phone}</FieldError>
          </div>

          <div className="pt-1">
            <Button type="submit" size="xl" block loading={loading} data-cta="signup-submit" className="group">
              {loading ? AUTH.creating : draft ? AUTH.submit : AUTH.submitNoDraft}
              {loading ? null : <ArrowLeft className="size-[1.125rem] transition-transform duration-[var(--dur-2)] group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />}
            </Button>
            <TermsLine lead={AUTH.termsLine} className="mt-3 text-center" />
          </div>
        </form>
      </AuthCard>
      <AuthFootnote>
        {AUTH.haveAccount} <Link href={`/auth/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`}>{AUTH.signinLink}</Link>
      </AuthFootnote>
    </>
  )
}
