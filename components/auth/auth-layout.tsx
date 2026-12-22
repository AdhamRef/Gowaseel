import type { ReactNode } from "react"
import Link from "next/link"
import { AlertCircle, Coins, FileClock, Info, ShieldCheck } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { AUTH } from "@/content/copy"
import { cn } from "@/lib/utils"
import { SavedPlanPanel } from "./draft-summary"

/**
 * Sign-in / sign-up layout (Direction B «بنكي», WP3): the account-opening form
 * on the cool canvas. One form column; on desktop a "your saved plan" statement
 * sits beside it (draft-summary.tsx) so the visitor sees nothing is lost.
 * Under the form: a key-facts trust strip with the exact MESSAGING facts.
 */

/** The preview half is claimed only while the free trial is on (caps.trial). */
export function trustPoints(trial: boolean) {
  return [
    { icon: <ShieldCheck aria-hidden />, hue: "violet" as const, text: trial ? AUTH.trust.planTrial : AUTH.trust.plan },
    { icon: <Coins aria-hidden />, hue: "amber" as const, text: AUTH.trust.pay },
    { icon: <FileClock aria-hidden />, hue: "emerald" as const, text: AUTH.trust.source },
  ]
}

export function AuthLayout({ children, trust = true, trial = false, callbackUrl = null }: { children: ReactNode; trust?: boolean; trial?: boolean; callbackUrl?: string | null }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 w-full max-w-[64rem] items-center justify-between gap-4 px-4 sm:px-6">
          <Logo size="sm" />
          <Link href="/contact?topic=SUPPORT" className="inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground">
            {AUTH.footer.help}
          </Link>
        </div>
      </header>

      <main id="main" className="flex-1 px-4 pb-12 pt-6 sm:px-6 sm:pt-10">
        <div className="mx-auto grid w-full max-w-[64rem] grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1fr)_27rem]">
          <div className="mx-auto w-full min-w-0 max-w-[30rem]">
            {children}
            {trust ? <TrustStrip trial={trial} className="lg:hidden" /> : null}
          </div>
          <aside className="hidden lg:sticky lg:top-10 lg:block" aria-label={AUTH.panel.title}>
            {/* The homepage's blue stage: what is saved for you, then the three facts. */}
            <div className="hero-stage relative isolate overflow-hidden rounded-3xl p-7 shadow-xl">
              <div aria-hidden className="hero-dots absolute inset-0 -z-10" />
              <SavedPlanPanel callbackUrl={callbackUrl} />
              {trust ? (
                <ul className="mt-7 space-y-4">
                  {trustPoints(trial).map((t) => (
                    <li key={t.text} className="flex items-center gap-3 text-sm font-semibold text-white">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15 [&>svg]:size-5">{t.icon}</span>
                      {t.text}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </aside>
        </div>
      </main>

      <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-1 gap-y-1 px-4 pb-6 text-meta text-muted-foreground">
        <span className="px-2">© جوميكسو</span>
        <Link href="/" className="inline-flex h-11 items-center px-2 hover:text-foreground">{AUTH.footer.home}</Link>
        <Link href="/terms" className="inline-flex h-11 items-center px-2 hover:text-foreground">{AUTH.footer.terms}</Link>
        <Link href="/privacy" className="inline-flex h-11 items-center px-2 hover:text-foreground">{AUTH.footer.privacy}</Link>
      </footer>
    </div>
  )
}

/** Key-facts strip (bank «key facts» box): one bordered strip, hairlines between facts. */
function TrustStrip({ trial, className }: { trial: boolean; className?: string }) {
  return (
    <ul aria-label="ليه جوميكسو" className={cn("mt-6 divide-y rounded-2xl border bg-card", className)}>
      {trustPoints(trial).map((t) => (
        <li key={t.text} className="flex items-center gap-3 px-4 py-3 text-sm text-foreground">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary [&>svg]:size-4">{t.icon}</span>
          {t.text}
        </li>
      ))}
    </ul>
  )
}

/** The card that holds an auth form. */
export function AuthCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-3xl border bg-card p-5 text-card-foreground shadow-card sm:p-8", className)}>{children}</div>
}

/** Heading at the top of each auth card (start-aligned, like a bank form). */
export function AuthHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-h2 font-bold text-foreground">{title}</h1>
      {description ? <p className="mt-1.5 text-sm text-muted-foreground">{description}</p> : null}
    </div>
  )
}

/** "or" divider between social and email sign-in. */
export function AuthDivider({ label = "أو" }: { label?: string }) {
  return (
    <div className="relative my-5 text-center text-meta text-muted-foreground">
      <span className="absolute inset-x-0 top-1/2 border-t" aria-hidden />
      <span className="relative bg-card px-3">{label}</span>
    </div>
  )
}

/** Small text row under the card ("Don't have an account? …"). */
export function AuthFootnote({ children }: { children: ReactNode }) {
  return <p className="mt-5 text-center text-sm text-muted-foreground [&_a]:font-semibold [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline">{children}</p>
}

export function AuthAlert({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) {
  const Icon = tone === "error" ? AlertCircle : Info
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mb-5 flex items-start gap-2 rounded-lg px-3.5 py-3 text-sm ring-1 ring-inset",
        tone === "error" ? "bg-destructive-soft text-destructive-ink ring-destructive/20" : "bg-info-soft text-info-ink ring-primary/15",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

/** Google's own multicolour «G» (brand artwork, kept as-is). */
export function GoogleIcon() {
  return (
    <svg className="size-[1.125rem]" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}
