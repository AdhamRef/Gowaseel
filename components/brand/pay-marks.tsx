import { cn } from "@/lib/utils"

/**
 * Accepted payment methods as neutral labelled chips (design-system-b §5.16).
 *
 * No official logo files are available, so this never draws or imitates a
 * brand's logo: each method is a plain text chip in our own tokens. When the
 * owner supplies the official artwork (from each brand's media kit) it goes in
 * `public/pay/` and is wired here.
 *
 * InstaPay is NOT confirmed as accepted (owner decision pending). It renders only
 * when it is passed explicitly in `methods` AND `PAY_METHODS_CONFIG.instapay` is
 * turned on, so a caller can't show it by mistake.
 */
export type PayMethod = "vodafone-cash" | "instapay"

export const PAY_METHODS_CONFIG: Record<PayMethod, boolean> = {
  "vodafone-cash": true,
  // Owner to confirm before this is switched on (FUNNEL.md, "Owner inputs").
  instapay: false,
}

const LABEL: Record<PayMethod, { ar: string; latin: string }> = {
  "vodafone-cash": { ar: "فودافون كاش", latin: "Vodafone Cash" },
  instapay: { ar: "إنستاباي", latin: "InstaPay" },
}

/** Methods that are actually on (in the order asked). Default: Vodafone Cash only. */
export function enabledPayMethods(methods: readonly PayMethod[] = ["vodafone-cash"], config = PAY_METHODS_CONFIG): PayMethod[] {
  return methods.filter((m, i) => config[m] && methods.indexOf(m) === i)
}

export function PayMarks({
  methods = ["vodafone-cash"],
  className,
  size = "md",
  showLatin = false,
}: {
  methods?: readonly PayMethod[]
  className?: string
  size?: "sm" | "md"
  /** Add the Latin name in small text next to the Arabic one. */
  showLatin?: boolean
}) {
  const list = enabledPayMethods(methods)
  if (!list.length) return null
  return (
    <ul aria-label="طرق الدفع" className={cn("flex flex-wrap items-center gap-2", className)}>
      {list.map((m) => (
        <li
          key={m}
          data-pay-method={m}
          className={cn(
            "inline-flex items-center gap-2 rounded-md border bg-card font-semibold text-foreground",
            size === "sm" ? "h-8 px-2.5 text-xs" : "h-10 px-3 text-sm",
          )}
        >
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-subtle-foreground" />
          <span>{LABEL[m].ar}</span>
          {showLatin ? (
            <span dir="ltr" className="num text-xs font-medium text-muted-foreground">
              {LABEL[m].latin}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
