"use client"

import { useEffect, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Sticky mobile action bar (design-system-b §5.14). Phones only (`md:hidden`).
 * One per screen; its page reserves `pb-28` on mobile. Hidden while the
 * on-screen keyboard is open (visualViewport). While the consent bar shows it moves
 * above it (`html[data-consent-open] [data-action-bar]` in globals.css).
 *
 *   <ActionBar label="المبلغ" value="799 ج.م">
 *     <Button size="xl">ارفع صورة التحويل</Button>
 *   </ActionBar>
 */
export function ActionBar({
  label,
  value,
  children,
  className,
  always = false,
}: {
  label?: ReactNode
  value?: ReactNode
  /** The primary action (a `size="xl"` Button). */
  children: ReactNode
  className?: string
  /** Also show from md up (rare: dense desktop flows). */
  always?: boolean
}) {
  const keyboard = useKeyboardOpen()
  if (keyboard) return null
  return (
    <div
      data-action-bar
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-bar backdrop-blur",
        !always && "md:hidden",
        className,
      )}
    >
      <div className="mx-auto flex max-w-[40rem] items-center gap-3">
        {label || value ? (
          <div className="min-w-0 flex-1">
            {label ? <p className="truncate text-meta text-muted-foreground">{label}</p> : null}
            {value ? <p className="num line-clamp-2 font-semibold leading-snug text-foreground">{value}</p> : null}
          </div>
        ) : null}
        <div className={cn("shrink-0 [&>*]:min-w-[10rem]", !(label || value) && "flex-1 [&>*]:w-full")}>{children}</div>
      </div>
    </div>
  )
}

/** True while the on-screen keyboard takes a big part of the viewport. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const onResize = () => setOpen(window.innerHeight - vv.height > 150)
    vv.addEventListener("resize", onResize)
    return () => vv.removeEventListener("resize", onResize)
  }, [])
  return open
}
