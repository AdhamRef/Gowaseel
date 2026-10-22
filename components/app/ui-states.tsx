import type { ReactNode } from "react"
import type { Tone } from "@/lib/client/format"
import {
  Callout,
  EmptyState as KitEmpty,
  ErrorState as KitError,
  KpiCard,
  LoadingRows,
  PageHeader as KitPageHeader,
  StatusPill,
} from "@/components/kit"

/**
 * Compatibility layer: older pages import these names; they now render the
 * 2026 design-system components from components/kit.
 */

export function StatusBadge({ label, tone }: { label: string; tone: Tone }) {
  return <StatusPill label={label} tone={tone} dot />
}

export function PageHeader(props: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6">
      <KitPageHeader {...props} />
    </div>
  )
}

export function EmptyState(props: { title: string; description?: string; action?: ReactNode }) {
  return <KitEmpty {...props} />
}

export function ErrorState(props: { message: string; onRetry?: () => void }) {
  return <KitError {...props} />
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return <LoadingRows rows={rows} />
}

/** Must appear on any screen showing demo data. */
export function DemoBanner() {
  return (
    <div className="mb-4">
      <Callout tone="demo" title="وضع تجريبي">
        النتائج دي بيانات وهمية للتجربة فقط — مش شركات حقيقية، والأرقام مش للاتصال، ومش بتخصم من رصيدك المدفوع.
      </Callout>
    </div>
  )
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return <KpiCard label={label} value={value} hint={hint} hue="navy" />
}
