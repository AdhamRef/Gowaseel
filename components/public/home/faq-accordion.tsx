"use client"

import type { ReactNode } from "react"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import { Plus } from "lucide-react"

/** FAQ accordion (help-centre rows): 56px rows, «+» that turns to «×», first answer open. */
export function FaqAccordion({ items }: { items: { q: string; a: ReactNode; icon?: ReactNode }[] }) {
  return (
    <AccordionPrimitive.Root type="single" collapsible defaultValue="item-0" className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
      {items.map((it, i) => (
        <AccordionPrimitive.Item key={it.q} value={`item-${i}`}>
          <AccordionPrimitive.Header className="flex">
            <AccordionPrimitive.Trigger className="group flex min-h-14 flex-1 items-center justify-between gap-4 px-5 py-4 text-start font-semibold text-foreground outline-none transition-colors duration-[var(--dur-1)] hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6">
              {it.q}
              <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full border text-primary transition-transform duration-[var(--dur-2)] group-data-[state=open]:rotate-45 motion-reduce:transition-none">
                <Plus className="size-4" />
              </span>
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <div className="max-w-[40rem] px-5 pb-5 text-body text-muted-foreground sm:px-6">{it.a}</div>
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  )
}
