import { MessageCircle } from "lucide-react"
import { BUSINESS, digitsOnly } from "@/content/business"
import { FOUNDER } from "@/content/social-proof"
import { PLAN } from "@/content/copy"
import { cn } from "@/lib/utils"

const S = PLAN.flow.summary
const firstName = BUSINESS.ownerName?.split(" ")[0] ?? ""

/** The founder's face + a prefilled WhatsApp link (shown only when the owner identity is filled in). */
export const FOUNDER_LINK =
  FOUNDER.enabled && BUSINESS.ownerName && BUSINESS.whatsapp
    ? { name: BUSINESS.ownerName, firstName, photo: FOUNDER.photo, href: `https://wa.me/${digitsOnly(BUSINESS.whatsapp)}?text=${encodeURIComponent(S.askWa(firstName))}` }
    : null

export function FounderLink({ variant = "card", lead = S.ask, cta = S.askCta, className }: { variant?: "card" | "inline"; lead?: string; cta?: string; className?: string }) {
  if (!FOUNDER_LINK) return null
  return (
    <a
      href={FOUNDER_LINK.href}
      target="_blank"
      rel="noopener noreferrer"
      data-cta="founder-whatsapp"
      className={cn(
        "group flex min-h-11 items-center gap-3",
        variant === "card" ? "rounded-xl border bg-card p-3.5 transition-colors duration-[var(--dur-1)] hover:border-border-strong" : "justify-center",
        className,
      )}
    >
      {FOUNDER_LINK.photo ? <img src={FOUNDER_LINK.photo} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover ring-1 ring-border" /> : null}
      <span className="min-w-0 text-sm">
        <span className="block text-meta text-muted-foreground">
          {lead} {variant === "card" ? FOUNDER_LINK.name : null}
        </span>
        <span className="flex items-center gap-1.5 font-semibold text-success-ink group-hover:underline group-hover:underline-offset-4">
          <MessageCircle className="size-4" aria-hidden /> {cta}
        </span>
      </span>
    </a>
  )
}
