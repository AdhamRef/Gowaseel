import Link from "next/link"
import type { ReactNode } from "react"
import { X } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { ONBOARDING } from "@/content/copy"
import { UtmCapture } from "@/components/public/utm-capture"

/** Focused layout for the public funnel: logo, progress, exit — no site nav. */
export function FunnelShell({ step, total, label, children }: { step?: number; total?: number; label?: string; children: ReactNode }) {
  const pct = step !== undefined && total ? Math.round(((step + 1) / total) * 100) : null
  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-mk-navy">
      <UtmCapture />
      <div aria-hidden className="mk-haze pointer-events-none absolute inset-x-0 top-0 -z-10 h-96" />
      {pct !== null ? (
        <div className="h-1 bg-white/[0.06]">
          <div
            role="progressbar"
            aria-label="التقدم في تجهيز الحملة"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={(step ?? 0) + 1}
            className="h-full bg-cta shadow-[0_0_12px_rgba(59,103,214,0.8)] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          {label ? (
            <p className="text-sm text-mk-muted" aria-live="polite">
              {label}
            </p>
          ) : null}
          <Link href="/" aria-label={ONBOARDING.exit} title={ONBOARDING.exit} className="flex h-9 w-9 items-center justify-center rounded-lg text-mk-muted hover:bg-white/[0.06] hover:text-mk-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50">
            <X className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </header>
      <main id="main" className="flex flex-1 justify-center px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {children}
      </main>
    </div>
  )
}
