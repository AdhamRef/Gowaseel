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
    <div className="relative isolate flex min-h-dvh flex-col bg-white">
      <UtmCapture />
      <div aria-hidden className="gw-dot-pattern pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      {pct !== null ? (
        <div className="h-1 bg-gray-100">
          <div
            role="progressbar"
            aria-label="التقدم في تجهيز الحملة"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={(step ?? 0) + 1}
            className="h-full bg-gradient-to-l from-[#EA2264] to-[#640D5F] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo size="sm" />
        <div className="flex items-center gap-3">
          {label ? (
            <p className="text-sm text-gray-500" aria-live="polite">
              {label}
            </p>
          ) : null}
          <Link href="/" aria-label={ONBOARDING.exit} title={ONBOARDING.exit} className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA2264]/40">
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
