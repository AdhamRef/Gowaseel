"use client"

import { useState, type KeyboardEvent } from "react"
import { MessageSquareText, Star, X } from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

/**
 * Minimum Google rating as stars (half-star steps). Click a star half, or
 * use the arrow keys (it is a slider for screen readers and keyboards).
 */

const fmt = (n: number, locale: "ar" | "en") => n.toLocaleString(locale === "en" ? "en-US" : "ar-EG", { maximumFractionDigits: 1 })

export function StarRatingInput({
  id,
  value,
  onChange,
  label,
  anyLabel,
  valueText,
  clearLabel,
  min = 1,
  locale = "ar",
  disabled,
}: {
  id?: string
  value: number | null | undefined
  onChange: (v: number | null) => void
  label: string
  /** Readout with no minimum (e.g. «أي تقييم»). */
  anyLabel: string
  /** Readout for a minimum, e.g. (n) => `${n} نجوم أو أكتر`. */
  valueText: (n: string) => string
  clearLabel: string
  min?: number
  locale?: "ar" | "en"
  disabled?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const rtl = locale !== "en"
  const shown = hover ?? value ?? 0
  const set = (n: number) => onChange(Math.max(min, Math.min(5, Math.round(n * 2) / 2)))

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const up = rtl ? "ArrowLeft" : "ArrowRight"
    const down = rtl ? "ArrowRight" : "ArrowLeft"
    const cur = value ?? 0
    if (e.key === up || e.key === "ArrowUp") set(cur ? cur + 0.5 : min)
    else if (e.key === down || e.key === "ArrowDown") {
      if (cur <= min) onChange(null)
      else set(cur - 0.5)
    }
    else if (e.key === "Home") onChange(null)
    else if (e.key === "End") set(5)
    else if (e.key === "Delete" || e.key === "Backspace") onChange(null)
    else return
    e.preventDefault()
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-3", disabled && "pointer-events-none opacity-60")} dir={rtl ? "rtl" : "ltr"}>
      <div
        id={id}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value ?? 0}
        aria-valuetext={value ? valueText(fmt(value, locale)) : anyLabel}
        aria-disabled={disabled || undefined}
        onKeyDown={onKeyDown}
        onMouseLeave={() => setHover(null)}
        className="flex items-center gap-0.5 rounded-xl p-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {[1, 2, 3, 4, 5].map((n) => {
          const fill = shown >= n ? 1 : shown >= n - 0.5 ? 0.5 : 0
          return (
            <span key={n} className="relative h-8 w-8 shrink-0">
              <Star className="h-8 w-8 text-[#E2E8F0]" fill="currentColor" strokeWidth={1.25} aria-hidden />
              {fill ? (
                <span className="absolute inset-y-0 start-0 flex overflow-hidden" style={{ width: `${fill * 100}%` }} aria-hidden>
                  <Star className="h-8 w-8 shrink-0 text-amber-400" fill="currentColor" strokeWidth={1.25} />
                </span>
              ) : null}
              {/* Two hit areas per star: the start half = n − ½, the end half = n. */}
              <button type="button" tabIndex={-1} aria-hidden onMouseEnter={() => setHover(n - 0.5 < min ? min : n - 0.5)} onClick={() => set(n - 0.5)} className="absolute inset-y-0 start-0 w-1/2 cursor-pointer" />
              <button type="button" tabIndex={-1} aria-hidden onMouseEnter={() => setHover(n)} onClick={() => set(n)} className="absolute inset-y-0 end-0 w-1/2 cursor-pointer" />
            </span>
          )
        })}
      </div>
      <span className={cn("text-sm font-semibold tabular-nums", value ? "text-foreground" : "text-muted-foreground")} aria-hidden>
        {hover ? valueText(fmt(hover, locale)) : value ? valueText(fmt(value, locale)) : anyLabel}
      </span>
      {value ? (
        <button type="button" onClick={() => onChange(null)} className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="h-3 w-3" aria-hidden /> {clearLabel}
        </button>
      ) : null}
    </div>
  )
}

/** Review-count stops (0 = no minimum). */
export const REVIEW_STOPS = [0, 5, 10, 25, 50, 100, 250, 500, 1000]

/** Minimum number of Google reviews on a stepped slider. */
export function ReviewCountInput({
  id,
  value,
  onChange,
  label,
  anyLabel,
  valueText,
  locale = "ar",
  disabled,
}: {
  id?: string
  value: number | null | undefined
  onChange: (v: number | null) => void
  label: string
  anyLabel: string
  valueText: (n: string) => string
  locale?: "ar" | "en"
  disabled?: boolean
}) {
  const rtl = locale !== "en"
  // Nearest stop at or below the stored value (older campaigns may hold other numbers).
  let idx = 0
  if (value) REVIEW_STOPS.forEach((s, i) => s <= value && (idx = i))
  const n = REVIEW_STOPS[idx]
  const text = n ? valueText(n.toLocaleString(locale === "en" ? "en-US" : "ar-EG")) : anyLabel
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-center", disabled && "opacity-60")} dir={rtl ? "rtl" : "ltr"}>
      <span className={cn("inline-flex min-w-[9.5rem] items-center gap-2 text-sm font-semibold tabular-nums", n ? "text-foreground" : "text-muted-foreground")}>
        <MessageSquareText className="h-4 w-4 text-[#3B67D6]" aria-hidden /> {text}
      </span>
      <Slider
        id={id}
        dir={rtl ? "rtl" : "ltr"}
        min={0}
        max={REVIEW_STOPS.length - 1}
        step={1}
        value={[idx]}
        disabled={disabled}
        onValueChange={([i]) => onChange(REVIEW_STOPS[i] || null)}
        thumbProps={{ "aria-label": label, "aria-valuetext": text }}
        className="max-w-sm flex-1 py-2 [&_[data-slot=slider-range]]:bg-[#3B67D6] [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:border-[#3B67D6]"
      />
    </div>
  )
}
