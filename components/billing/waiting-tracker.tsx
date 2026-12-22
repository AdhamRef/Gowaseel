import type { ReactNode } from "react"
import { Tracker } from "@/components/kit/tracker"
import { LiveDot } from "@/components/kit/status-badge"
import { PAYMENT } from "@/content/copy"
import { trackerStates } from "./logic"

/**
 * The payment transfer tracker «١ حوّل · ٢ ارفع الصورة · ٣ بنراجع ونشغّل»,
 * driven by the order status. While the order is under review, step 3 carries
 * the teal live dot (the app's only infinite animation, shown only then).
 * `status` null = before an order exists (confirm-and-pay screen).
 */
export function PaymentTracker({ status, autoStart, meta, orientation = "auto", className }: { status: string | null; /** True only when the order carries a saved plan, which starts by itself once paid. */ autoStart: boolean; meta?: [ReactNode?, ReactNode?, ReactNode?]; orientation?: "auto" | "horizontal" | "vertical"; className?: string }) {
  const states = trackerStates(status ?? "AWAITING_TRANSFER")
  const reviewing = status === "PENDING_REVIEW"
  return (
    <Tracker
      label="خطوات الدفع"
      orientation={orientation}
      className={className}
      steps={PAYMENT.steps.map((label, i) => ({
        label: i === 2 && !autoStart ? PAYMENT.topUp.lastStep : label,
        state: states[i],
        meta:
          i === 2 && reviewing ? (
            <span className="inline-flex items-center gap-2 text-teal-ink">
              <LiveDot /> {PAYMENT.wait.reviewing}
            </span>
          ) : (
            meta?.[i] ?? (i === 2 && !autoStart ? PAYMENT.topUp.lastStepMeta : PAYMENT.checkout.howMeta[i])
          ),
      }))}
    />
  )
}
