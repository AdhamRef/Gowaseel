"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import { track } from "@/lib/client/track"
import { cn } from "@/components/public/cn"

export interface FaqListItem {
  id: string
  q: string
  a: string
  topic?: string
}

/**
 * Landing FAQ (help-centre style): topic chips filter the list; 56px rows with a
 * «+» that turns to «×». Records which purchase question was opened
 * (`faq_opened`, id only, once per question). Never animated in.
 */
export function FaqList({ items, topics }: { items: FaqListItem[]; topics?: Record<string, string> }) {
  const [topic, setTopic] = useState<string>("all")
  const present = topics ? Object.keys(topics).filter((k) => k === "all" || items.some((i) => i.topic === k)) : []
  const shown = topic === "all" ? items : items.filter((i) => i.topic === topic)
  return (
    <div>
      {topics && present.length > 2 ? (
        <div role="group" aria-label="فلتر الأسئلة" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {present.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={topic === k}
              onClick={() => setTopic(k)}
              className={cn(
                "inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors duration-[var(--dur-1)] md:h-9",
                topic === k ? "border-primary/30 bg-accent text-accent-foreground" : "border-border-strong bg-card text-foreground hover:bg-canvas",
              )}
            >
              {topics[k]}
            </button>
          ))}
        </div>
      ) : null}
      <AccordionPrimitive.Root
        type="single"
        collapsible
        onValueChange={(id) => {
          if (id) track("faq_opened", { label: id, placement: "home" }, { once: `faq_opened:${id}` })
        }}
        className="divide-y overflow-hidden rounded-xl border bg-card shadow-card"
      >
        {shown.map((f) => (
          <AccordionPrimitive.Item key={f.id} value={f.id}>
            <AccordionPrimitive.Header className="flex">
              <AccordionPrimitive.Trigger className="group flex min-h-14 flex-1 items-center justify-between gap-4 px-5 py-4 text-start font-semibold text-foreground outline-none transition-colors duration-[var(--dur-1)] hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6">
                {f.q}
                <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full border text-primary transition-transform duration-[var(--dur-2)] group-data-[state=open]:rotate-45 motion-reduce:transition-none">
                  <Plus className="size-4" />
                </span>
              </AccordionPrimitive.Trigger>
            </AccordionPrimitive.Header>
            <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
              <p className="max-w-[40rem] px-5 pb-5 text-body text-muted-foreground sm:px-6">{f.a}</p>
            </AccordionPrimitive.Content>
          </AccordionPrimitive.Item>
        ))}
      </AccordionPrimitive.Root>
    </div>
  )
}
