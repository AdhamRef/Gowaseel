"use client"

import { Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatNumber } from "@/lib/client/format"
import { ChoiceChips } from "./choice-chips"

/** Steps grow with the number so ± stays useful from 10 to 1,000. */
const stepFor = (n: number) => (n < 50 ? 5 : n < 200 ? 10 : n < 500 ? 25 : 50)

/** How many companies: quick presets, or − / + / type an exact number. */
export function CountInput({
  id,
  value,
  onChange,
  presets,
  min = 1,
  max = 1000,
  unit,
  label,
}: {
  id?: string
  value: number
  onChange: (n: number) => void
  presets: readonly number[]
  min?: number
  max?: number
  /** Word after the number («شركة»). */
  unit: string
  label: string
}) {
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)))
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="flex items-center gap-1.5" role="group" aria-label={label}>
        <Button type="button" variant="outline" size="icon" className="h-11 w-11 rounded-xl" disabled={value <= min} onClick={() => onChange(clamp(value - stepFor(value - 1)))} aria-label="أقل">
          <Minus aria-hidden />
        </Button>
        <div className="relative">
          <Input
            id={id}
            dir="ltr"
            inputMode="numeric"
            aria-label={label}
            className="h-11 w-24 rounded-xl bg-white text-center text-lg font-bold tabular-nums"
            value={String(value)}
            onChange={(e) => onChange(clamp(Number(e.target.value.replace(/\D/g, "")) || min))}
          />
        </div>
        <Button type="button" variant="outline" size="icon" className="h-11 w-11 rounded-xl" disabled={value >= max} onClick={() => onChange(clamp(value + stepFor(value)))} aria-label="أكتر">
          <Plus aria-hidden />
        </Button>
        <span className="ms-1 text-sm text-muted-foreground">{unit}</span>
      </div>
      <ChoiceChips
        label={`${label} — اختيارات سريعة`}
        value={presets.includes(value) ? String(value) : null}
        onChange={(v) => onChange(Number(v))}
        options={presets.map((n) => ({ v: String(n), label: formatNumber(n) }))}
        className="tabular-nums"
      />
    </div>
  )
}
