import { MessageCircle } from "lucide-react"
import { HOME } from "@/content/copy"
import { SOCIAL_PROOF_COPY as C } from "@/content/social-proof"
import { Guilloche } from "@/components/brand/guilloche"
import type { ContactView, FounderView } from "@/server/public/social-proof"
import { cn } from "@/components/public/cn"
import { BTN_SECONDARY } from "./ui"
import { MockTag } from "./social-proof"

/**
 * The founder seal: a real person behind the product, in his own words, reachable
 * on WhatsApp. Sits beside the key facts under the hero and in the FAQ aside.
 * Photo, name and quote are the owner's (content/social-proof.ts, MESSAGING.md).
 * No signature graphic: we don't draw a real person's signature.
 */
export function FounderSeal({ f, contact, className, compact = false }: { f: FounderView; contact?: ContactView | null; className?: string; compact?: boolean }) {
  const wa = f.href.includes("wa.me")
  const hours = contact && !contact.mock ? contact.hours : undefined
  return (
    <figure className={cn("relative isolate overflow-hidden rounded-xl border bg-card p-5 shadow-card sm:p-6", className)}>
      <Guilloche variant="rosette" className="absolute -end-16 -top-16 -z-10 size-56 text-primary/[0.08]" />
      <div className="flex items-center gap-4">
        {f.photo ? (
          <img src={f.photo} alt={f.name} width={72} height={72} loading="lazy" className={cn("shrink-0 rounded-full object-cover ring-4 ring-accent", compact ? "size-14" : "size-[4.5rem]")} />
        ) : null}
        <figcaption className="min-w-0">
          <span className="block font-semibold text-foreground">{f.name}</span>
          <span className="block text-meta text-muted-foreground">{C.founder.role}</span>
          {f.mock ? <MockTag className="mt-1" /> : null}
        </figcaption>
      </div>
      <blockquote className="mt-4 text-body text-foreground">«{f.quote}»</blockquote>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a
          href={f.href}
          {...(f.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          data-cta="founder"
          className={cn(BTN_SECONDARY, "h-11 px-4 text-sm")}
        >
          <MessageCircle className="size-4 text-success" aria-hidden /> {wa ? HOME.faqAside.whatsapp : C.founder.ctaContact}
        </a>
        {hours ? <span className="text-meta text-muted-foreground">{hours}</span> : null}
      </div>
    </figure>
  )
}
