"use client"

import { useState } from "react"
import { ChevronDown, Plus } from "lucide-react"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import { track } from "@/lib/client/track"
import { HOME } from "@/content/copy"
import { cn } from "@/components/public/cn"
import { BTN_SECONDARY } from "./ui"

export interface FaqListItem {
  id: string
  q: string
  a: string
  topic?: string
}

/**
 * Landing FAQ: the five questions that decide a purchase, the rest behind one button; optional topic chips; 56px rows with a
 * «+» that turns to «×». Records which purchase question was opened
 * (`faq_opened`, id only, once per question). Never animated in.
 */
export function FaqList({ items, topics, initial, placement = "home" }: { items: FaqListItem[]; topics?: Record<string, string>; /** Show this many first, the rest behind one button. */ initial?: number; placement?: string }) {
  const [topic, setTopic] = useState<string>("all")
  const present = topics ? Object.keys(topics).filter((k) => k === "all" || items.some((i) => i.topic === k)) : []
  const [all, setAll] = useState(false)
  const matching = topic === "all" ? items : items.filter((i) => i.topic === topic)
  const shown = initial && !all ? matching.slice(0, initial) : matching
  const hidden = matching.length - shown.length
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
        defaultValue={initial ? items[0]?.id : undefined}
        onValueChange={(id) => {
          if (id) track("faq_opened", { label: id, placement }, { once: `faq_opened:${id}` })
        }}
        className="divide-y overflow-hidden rounded-2xl border bg-card shadow-card"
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
      {hidden > 0 ? (
        <button type="button" onClick={() => setAll(true)} className={cn(BTN_SECONDARY, "mt-4 h-12 w-full px-5 text-sm")}>
          {HOME.faqMore(hidden)} <ChevronDown className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}
