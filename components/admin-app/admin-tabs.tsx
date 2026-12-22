"use client"

import { useEffect, useRef, type ComponentProps } from "react"
import { SegmentedTabs } from "@/components/kit/tabs"
import { cn } from "@/lib/utils"

/**
 * Kit tabs for the admin: 44px targets on phones, and the active tab is
 * scrolled into view when a link opens a later one (the row never wraps).
 */
export function AdminTabs<T extends string>({ className, ...props }: ComponentProps<typeof SegmentedTabs<T>>) {
  const box = useRef<HTMLDivElement>(null)
  const { value } = props
  const loaded = props.options.map((o) => o.count ?? "").join()
  useEffect(() => {
    const row = box.current?.querySelector<HTMLElement>("[role=tablist]")
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!row || !tab) return
    // Only the row moves, never the page.
    const r = row.getBoundingClientRect()
    const t = tab.getBoundingClientRect()
    if (t.left < r.left || t.right > r.right) row.scrollLeft += t.left + t.width / 2 - (r.left + r.width / 2)
  }, [value, loaded])
  return (
    <div ref={box} className="min-w-0">
      <SegmentedTabs {...props} className={cn("max-md:h-[3.25rem]", className)} />
    </div>
  )
}
