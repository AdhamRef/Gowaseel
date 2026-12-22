"use client"

import { Briefcase, Check, GraduationCap } from "lucide-react"
import { HueDot, type Hue } from "@/components/kit"
import { cn } from "@/lib/utils"

export type Journey = "INDIVIDUAL" | "BUSINESS"

const OPTIONS: { value: Journey; title: string; desc: string; icon: typeof Briefcase; hue: Hue }[] = [
  { value: "INDIVIDUAL", title: "بدوّر على فرص", desc: "طالب، خريج، فريلانسر أو صاحب مهارة", icon: GraduationCap, hue: "violet" },
  { value: "BUSINESS", title: "بدوّر على عملاء", desc: "وكالة، فريق مبيعات أو مورد", icon: Briefcase, hue: "blue" },
]

/** Accessible radio-tile picker for the user's main journey. */
export function JourneyPicker({ value, onChange, name = "journey" }: { value: Journey | null; onChange: (v: Journey) => void; name?: string }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium text-foreground">إنت هنا عشان إيه؟</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((o) => {
          const checked = value === o.value
          return (
            <label
              key={o.value}
              className={cn(
                "relative flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 transition-colors focus-within:ring-2 focus-within:ring-ring/40",
                checked ? "border-primary bg-accent shadow-[0_0_0_1px_var(--primary)]" : "border-border-strong hover:border-input",
              )}
            >
              <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              <HueDot hue={o.hue} icon={<o.icon aria-hidden />} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{o.title}</span>
                <span className="block text-xs leading-5 text-muted-foreground">{o.desc}</span>
              </span>
              {checked ? (
                <span aria-hidden className="relative z-10 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-2.5 w-2.5" />
                </span>
              ) : null}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
