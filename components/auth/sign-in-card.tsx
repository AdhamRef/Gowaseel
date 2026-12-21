"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AuthAlert, AuthCard, AuthDivider, AuthFootnote, AuthHeading, GoogleIcon } from "./auth-layout"
import { DraftSummary, useCampaignDraft } from "./draft-summary"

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
    setLoading(true)
    setError(null)
    const res = await signIn("credentials", { email: email.trim(), password, redirect: false })
    if (!res || res.error) {
      setError("الإيميل أو كلمة السر مش صحيحين، أو الحساب موقوف.")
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
      <AuthHeading title="أهلًا بيك تاني" description="سجّل دخولك وكمّل من مكان ما وقفت." />
      {draft && callbackUrl.startsWith("/start") ? <DraftSummary draft={draft} mode="signin" /> : null}

      {notice ? <AuthAlert tone="info">{notice}</AuthAlert> : null}
      {error ? <AuthAlert>{error}</AuthAlert> : null}

      {googleEnabled ? (
        <>
          <Button type="button" variant="outline" size="lg" className="h-10 w-full" onClick={onGoogle} disabled={googleLoading}>
            <GoogleIcon />
            {googleLoading ? "جاري التحويل لجوجل..." : "الدخول بحساب جوجل"}
          </Button>
          <AuthDivider />
        </>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-[0.8125rem]">الإيميل</Label>
          <Input id="email" type="email" dir="ltr" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} className="text-left" placeholder="you@example.com" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-[0.8125rem]">كلمة السر</Label>
            <Link href="/contact?topic=SUPPORT" className="text-xs text-link hover:text-foreground hover:underline">
              مشكلة في الدخول؟
            </Link>
          </div>
          <div className="relative">
            <Input id="password" type={showPassword ? "text" : "password"} dir="ltr" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9 text-left" />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "اخفي كلمة السر" : "اظهر كلمة السر"}
              className="absolute left-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-focus"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <Button type="submit" size="lg" className="h-10 w-full shadow-[0_10px_28px_-12px_rgba(59,103,214,0.85)]" disabled={loading || !email || !password}>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {loading ? "جاري الدخول..." : "دخول"}
        </Button>
      </form>

    </AuthCard>
    <AuthFootnote>
      معندكش حساب؟{" "}
      <Link href={`/auth/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`}>اعمل حساب مجاني</Link>
    </AuthFootnote>
    </>
  )
}
