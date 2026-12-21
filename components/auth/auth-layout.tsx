import type { ReactNode } from "react"
import Link from "next/link"
import { Coins, ShieldCheck, Sparkles } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { HueDot } from "@/components/kit"
import { cn } from "@/lib/utils"

/**
 * Sign-in / sign-up layout (Clay-style): one centred column on navy —
 * logo on top, a single raised card, a quiet link row and a strip of honest
 * trust points underneath. Behind it: a faded blueprint grid + soft pastel glow.
 */
const TRUST = [
  { icon: <Sparkles aria-hidden />, hue: "violet" as const, text: "معاينات مجانية قبل ما تدفع" },
  { icon: <Coins aria-hidden />, hue: "amber" as const, text: "بتدفع على النتايج المؤهلة بس" },
  { icon: <ShieldCheck aria-hidden />, hue: "emerald" as const, text: "مصادر واضحة واحترام للخصوصية" },
]

/** Wide screens only: a real Cairo street (Unsplash License, credited) beside the form. Illustrative, no claims. */
const PANEL = {
  src: "/landing/photos/cairo-ataba.webp",
  title: "شركات ومحلات في كل منطقة في مصر.",
  body: "اختار النشاط والمنطقة، وجوميكسو يجمعلك المتاح منها ببيانات تواصله.",
  credit: "Photo: Ahmad Safwat / Unsplash — Ataba, Cairo",
}

function AuthPhotoPanel() {
  return (
    <aside aria-hidden className="relative hidden overflow-hidden border-s border-white/[0.06] lg:sticky lg:top-0 lg:block lg:h-dvh">
      <img src={PANEL.src} alt="" decoding="async" className="gw-kenburns absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070D1E] via-[#070D1E]/60 to-[#1d3d8f]/30" />
      <div className="absolute inset-y-0 start-0 w-24 bg-gradient-to-r from-transparent to-[#070D1E]/70" />
      <div className="absolute inset-x-0 bottom-0 p-10 xl:p-14">
        <p className="max-w-md text-3xl font-extrabold leading-[1.4] text-white">{PANEL.title}</p>
        <p className="mt-3 max-w-md text-base leading-7 text-white/80">{PANEL.body}</p>
        <p dir="ltr" className="mt-8 text-[0.6875rem] text-white/50">
          {PANEL.credit}
        </p>
      </div>
    </aside>
  )
}

export function AuthLayout({ children, trust = true }: { children: ReactNode; trust?: boolean }) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-mk-navy">
      <AuthBackdrop />
      <main id="main" className="flex flex-1 flex-col items-center px-4 pb-10 pt-10 sm:pt-16">
        <Logo size="md" />
        <div className="mt-8 w-full max-w-[25rem]">{children}</div>

        {trust ? (
          <ul className="mt-10 grid w-full max-w-[25rem] gap-2.5 sm:max-w-[40rem] sm:grid-cols-3 sm:gap-4" aria-label="ليه جوميكسو">
            {TRUST.map((t) => (
              <li key={t.text} className="flex items-center gap-2 text-[0.8125rem] leading-5 text-muted-foreground">
                <HueDot hue={t.hue} icon={t.icon} size="sm" />
                {t.text}
              </li>
            ))}
          </ul>
        ) : null}
      </main>

      <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-6 text-xs text-muted-foreground">
        <span>© جوميكسو</span>
        <Link href="/" className="hover:text-foreground">الموقع الرئيسي</Link>
        <Link href="/terms" className="hover:text-foreground">الشروط</Link>
        <Link href="/privacy" className="hover:text-foreground">الخصوصية</Link>
        <Link href="/contact?topic=SUPPORT" className="hover:text-foreground">المساعدة</Link>
      </footer>
    </div>
    <AuthPhotoPanel />
    </div>
  )
}

/** Decorative backdrop for auth/onboarding screens (parent: relative + isolate). */
export function AuthBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[38.75rem] overflow-hidden">
      <div className="glow-pastel absolute inset-0" />
      <div className="bg-grid-lines mask-radial-top absolute inset-0" />
    </div>
  )
}

/** The raised card that holds an auth form. */
export function AuthCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("card-sheen rounded-2xl border border-white/[0.08] bg-card p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_1px_2px_rgba(0,0,0,0.4),0_32px_64px_-28px_rgba(0,0,0,0.8),0_0_80px_-40px_rgba(59,103,214,0.45)] sm:p-8", className)}>
      {children}
    </div>
  )
}

/** Centred heading at the top of each auth card. */
export function AuthHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="mb-6 text-center">
      <h1 className="text-[1.375rem] font-semibold tracking-tight text-foreground">{title}</h1>
      {description ? <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{description}</p> : null}
    </div>
  )
}

/** "or" divider between social and email sign-in. */
export function AuthDivider({ label = "أو" }: { label?: string }) {
  return (
    <div className="relative my-5 text-center text-xs text-muted-foreground">
      <span className="absolute inset-x-0 top-1/2 border-t border-border" aria-hidden />
      <span className="relative bg-[#0F1935] px-3">{label}</span>
    </div>
  )
}

/** Small text row under the card ("Don't have an account? …"). */
export function AuthFootnote({ children }: { children: ReactNode }) {
  return <p className="mt-5 text-center text-[0.8125rem] text-muted-foreground [&_a]:font-medium [&_a]:text-link [&_a]:underline-offset-2 hover:[&_a]:underline">{children}</p>
}

export function AuthAlert({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "mb-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-[0.8125rem] leading-6 text-red-200"
          : "mb-4 rounded-md border border-cta/30 bg-cta/10 px-3 py-2 text-[0.8125rem] leading-6 text-[#C9D8FF]"
      }
    >
      {children}
    </p>
  )
}

export function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}
