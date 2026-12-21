"use client"

import type { ReactNode } from "react"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import { ChevronDown } from "lucide-react"

/** FAQ list styled like the original landing: icon tile + question, soft cards. */
export function FaqAccordion({ items }: { items: { q: string; a: ReactNode; icon: ReactNode }[] }) {
  return (
    <AccordionPrimitive.Root type="single" collapsible defaultValue="item-0" className="space-y-3">
      {items.map((it, i) => (
        <AccordionPrimitive.Item key={it.q} value={`item-${i}`} className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card shadow-mk-card transition-shadow data-[state=open]:border-mk-plum/30 data-[state=open]:shadow-[0_18px_40px_-24px_color-mix(in_srgb,var(--color-mk-plum)_45%,transparent)]">
          <AccordionPrimitive.Header>
            <AccordionPrimitive.Trigger className="group flex w-full items-center gap-3 px-5 py-4 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cta/15 text-link ring-1 ring-cta/25 [&_svg]:h-4 [&_svg]:w-4">{it.icon}</span>
              <span className="flex-1 text-[0.9375rem] font-bold text-foreground sm:text-base">{it.q}</span>
              <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-mk-plum" aria-hidden />
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <div className="px-5 pb-5 pr-[4.25rem] text-sm leading-7 text-muted-foreground sm:text-[0.9375rem]">{it.a}</div>
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  )
}
