"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { ArrowLeft, Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FIELD_LABEL } from "@/components/ui/field"
import { AUTH } from "@/content/copy"
import { AuthAlert, AuthCard, AuthDivider, AuthFootnote, AuthHeading, GoogleIcon } from "./auth-layout"
import { DraftSummary, useCampaignDraft } from "./draft-summary"

const S = AUTH.signin

export function SignInCard({ googleEnabled, callbackUrl, notice }: { googleEnabled: boolean; callbackUrl: string; notice?: string | null }) {
  const draft = useCampaignDraft()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError(null)
    const res = await signIn("credentials", { email: email.trim(), password, redirect: false })
    if (!res || res.error) {
      setError(S.error)
      setLoading(false)
      return
    }
    router.replace(callbackUrl)
    router.refresh()
  }

  async function onGoogle() {
    setGoogleLoading(true)
    setError(null)
    await signIn("google", { callbackUrl })
  }

  return (
    <>
      <AuthCard>
        <AuthHeading title={S.title} description={S.lead} />
        {draft && callbackUrl.startsWith("/start") ? <DraftSummary draft={draft} mode="signin" /> : null}

        {notice ? <AuthAlert tone="info">{notice}</AuthAlert> : null}
        {error ? <AuthAlert>{error}</AuthAlert> : null}

        {googleEnabled ? (
          <>
            <Button type="button" variant="outline" size="lg" block onClick={onGoogle} loading={googleLoading}>
              {googleLoading ? null : <GoogleIcon />}
              {googleLoading ? S.googleLoading : S.google}
            </Button>
            <AuthDivider />
          </>
        ) : null}

        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <div>
            <label htmlFor="si-email" className={FIELD_LABEL}>
              {AUTH.emailLabel}
            </label>
            <Input fieldSize="lg" id="si-email" type="email" dir="ltr" inputMode="email" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} className="text-start" placeholder="you@example.com" />
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="si-password" className={FIELD_LABEL}>
                {AUTH.passwordLabel}
              </label>
              <Link href="/contact?topic=SUPPORT" className="-my-2 inline-flex min-h-11 items-center text-meta font-medium text-primary underline-offset-4 hover:underline">
                {S.trouble}
              </Link>
            </div>
            <div className="relative">
              <Input fieldSize="lg" id="si-password" type={showPassword ? "text" : "password"} dir="ltr" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="pe-12 text-start" />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? AUTH.hidePassword : AUTH.showPassword}
                className="absolute end-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
          </div>
          {/* Enabled + checked on tap (never a pale disabled button): empty fields fail with the same honest message. */}
          <Button type="submit" size="xl" block loading={loading} className="group">
            {loading ? S.loading : S.submit}
            {loading ? null : <ArrowLeft className="size-[1.125rem] transition-transform duration-[var(--dur-2)] group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden />}
          </Button>
        </form>
      </AuthCard>
      <AuthFootnote>
        {S.noAccount} <Link href={`/auth/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`}>{S.signupLink}</Link>
      </AuthFootnote>
    </>
  )
}
