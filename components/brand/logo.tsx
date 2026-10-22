import Image from "next/image"
import Link from "next/link"
import { cn } from "@/lib/utils"

const SIZES = {
  xs: { img: 24, text: "text-[0.9375rem]" },
  sm: { img: 28, text: "text-base" },
  md: { img: 32, text: "text-lg" },
  lg: { img: 44, text: "text-2xl" },
} as const

/** The Gowasel logo (public/GWLogo.png) + wordmark. */
export function Logo({
  href = "/",
  size = "md",
  showWordmark = true,
  subtitle,
  inline = false,
  className,
}: {
  href?: string | null
  size?: keyof typeof SIZES
  showWordmark?: boolean
  subtitle?: string
  /** Show the subtitle as a small tag next to the wordmark instead of below it. */
  inline?: boolean
  className?: string
}) {
  const s = SIZES[size]
  const content = (
    <span className={cn("flex items-center gap-2", className)}>
      <Image src="/GWLogo.png" alt="شعار جو واصل" width={s.img} height={s.img} priority className="shrink-0" style={{ width: s.img, height: s.img }} />
      {showWordmark ? (
        <span className={cn("flex leading-tight", inline ? "items-center gap-1.5" : "flex-col")}>
          <span className={cn("font-semibold tracking-tight text-brand-navy", s.text)}>جو واصل</span>
          {subtitle ? (
            inline ? (
              <span className="rounded-[0.25rem] bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">{subtitle}</span>
            ) : (
              <span className="text-xs text-muted-foreground">{subtitle}</span>
            )
          ) : null}
        </span>
      ) : null}
    </span>
  )
  if (!href) return content
  return (
    <Link href={href} aria-label="جو واصل — الصفحة الرئيسية" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      {content}
    </Link>
  )
}
