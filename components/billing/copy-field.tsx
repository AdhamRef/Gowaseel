"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { Check, Copy } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PAYMENT } from "@/content/copy"
import { cn } from "@/lib/utils"

/**
 * A value the buyer types into Vodafone Cash (amount, wallet, order number):
 * big, tabular, LTR, with a 44px copy button that announces «اتنسخ» through an
 * aria-live region (no toast needed).
 */
export function CopyField({
  label,
  display,
  value,
  copyLabel,
  hint,
  size = "md",
  ltr = true,
  className,
}: {
  label: ReactNode
  /** What is shown (e.g. «799 جنيه», «010 1234 5678»). */
  display: ReactNode
  /** What goes on the clipboard (digits only). Null = no copy button. */
  value: string | null
  /** Accessible name of the copy button, e.g. «انسخ رقم المحفظة». */
  copyLabel: string
  hint?: ReactNode
  size?: "md" | "lg"
  ltr?: boolean
  className?: string
}) {
  const [done, setDone] = useState(false)
  const [msg, setMsg] = useState("")
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  async function copy() {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setDone(true)
      setMsg(PAYMENT.copied)
    } catch {
      setDone(false)
      setMsg(PAYMENT.copyFailed)
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setDone(false)
      setMsg("")
    }, 2200)
  }

  return (
    <div className={cn("flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3", className)}>
      <div className="min-w-0">
        <p className="text-meta text-muted-foreground">{label}</p>
        <p className={cn("mt-0.5 font-bold text-foreground", size === "lg" ? "text-h2 max-[360px]:text-xl" : "text-lg")}>
          {ltr ? (
            <bdi dir="ltr" className="num whitespace-nowrap">
              {display}
            </bdi>
          ) : (
            <span className="num whitespace-nowrap">{display}</span>
          )}
        </p>
        {hint ? <p className="mt-0.5 text-meta text-muted-foreground">{hint}</p> : null}
      </div>
      {value ? (
        <Button type="button" variant={done ? "secondary" : "outline"} onClick={copy} aria-label={copyLabel} className="shrink-0">
          {done ? <Check aria-hidden className="text-success" /> : <Copy aria-hidden />}
          {done ? PAYMENT.copied : PAYMENT.copy}
        </Button>
      ) : null}
      <span aria-live="polite" role="status" className="sr-only">
        {msg}
      </span>
    </div>
  )
}
