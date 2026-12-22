import Image from "next/image"
import Link from "next/link"
import { cn } from "@/lib/utils"

const SIZES = {
  xs: { img: 24, text: "text-base" },
  sm: { img: 28, text: "text-base" },
  md: { img: 32, text: "text-lg" },
  lg: { img: 44, text: "text-2xl" },
} as const

/** The Gomexo logo (public/GWLogo.png, never redrawn or mirrored) + the Kufi wordmark. */
export function Logo({
  href = "/",
  size = "md",
  showWordmark = true,
  subtitle,
  inline = false,
  tone = "dark",
  className,
}: {
  href?: string | null
  size?: keyof typeof SIZES
  showWordmark?: boolean
  subtitle?: string
  /** Show the subtitle as a small tag next to the wordmark instead of below it. */
  inline?: boolean
  /** "light" = white wordmark, for the navy `surface-ink` islands. */
  tone?: "dark" | "light"
  className?: string
}) {
  const s = SIZES[size]
  const content = (
    <span className={cn("flex items-center gap-2", className)}>
      <Image src="/GWLogo.png" alt="شعار جوميكسو" width={s.img} height={s.img} priority className="shrink-0" style={{ width: s.img, height: s.img }} />
      {showWordmark ? (
        <span className={cn("flex leading-tight", inline ? "items-center gap-1.5" : "flex-col")}>
          <span className={cn("font-display font-bold", tone === "light" ? "text-white" : "text-foreground", s.text)}>جوميكسو</span>
          {subtitle ? (
            inline ? (
              <span className={cn("rounded-xs px-1.5 py-0.5 text-xs font-semibold", tone === "light" ? "bg-white/10 text-ink-muted" : "bg-accent text-accent-foreground")}>{subtitle}</span>
            ) : (
              <span className={cn("text-xs", tone === "light" ? "text-ink-muted" : "text-muted-foreground")}>{subtitle}</span>
            )
          ) : null}
        </span>
      ) : null}
    </span>
  )
  if (!href) return content
  return (
    <Link href={href} aria-label="جوميكسو — الصفحة الرئيسية" className="inline-flex min-h-11 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      {content}
    </Link>
  )
}
