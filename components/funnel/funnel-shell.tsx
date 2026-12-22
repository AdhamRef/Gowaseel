import Link from "next/link"
import type { ReactNode } from "react"
import { X } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { ONBOARDING } from "@/content/copy"
import { UtmCapture } from "@/components/public/utm-capture"
import { cn } from "@/lib/utils"

/**
 * Focused layout for the public funnel (Direction B): white header with the
 * logo and an exit, the cool canvas below, no site nav. An optional thin
 * progress line (primary, grows from the reading start).
 */
export function FunnelShell({ step, total, label, children, className }: { step?: number; total?: number; label?: string; children: ReactNode; className?: string }) {
  const pct = step !== undefined && total ? Math.round(((step + 1) / total) * 100) : null
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <UtmCapture />
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 w-full max-w-[72rem] items-center justify-between gap-4 px-4 sm:px-6">
          <Logo size="sm" />
          <div className="flex items-center gap-2">
            {label ? (
              <p className="text-meta text-muted-foreground" aria-live="polite">
                {label}
              </p>
            ) : null}
            <Link href="/" aria-label={ONBOARDING.exit} title={ONBOARDING.exit} className="flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground">
              <X className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
        {pct !== null ? (
          <div className="h-[3px] bg-muted">
            <div
              role="progressbar"
              aria-label="التقدم في تجهيز الخطة"
              aria-valuemin={1}
              aria-valuemax={total}
              aria-valuenow={(step ?? 0) + 1}
              className="h-full origin-right bg-primary transition-[width] duration-[var(--dur-4)] ease-[var(--ease-out)] motion-reduce:transition-none"
              style={{ width: `${pct}%` }}
            />
          </div>
        ) : null}
      </header>
      <main id="main" className={cn("flex flex-1 justify-center px-4 pb-16 pt-6 sm:px-6 sm:pt-10", className)}>
        {children}
      </main>
    </div>
  )
}
