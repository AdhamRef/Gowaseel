import { Clock, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BUSINESS, digitsOnly } from "@/content/business"
import { FOUNDER } from "@/content/social-proof"
import { PAYMENT } from "@/content/copy"
import { cn } from "@/lib/utils"

const NAME = BUSINESS.ownerName?.trim() ?? ""
/** The real founder (content/business.ts). Hidden when the owner identity is not filled in. */
export const FOUNDER_ON = FOUNDER.enabled && !!NAME

/** The number already published on /contact, for when the admin support setting is empty. */
const PUBLIC_WHATSAPP = BUSINESS.whatsapp ? `https://wa.me/${digitsOnly(BUSINESS.whatsapp)}` : null

/**
 * The real person next to the money (neutral wording: no unconfirmed first-person quote).
 * WhatsApp from the business setting (`whatsappLink`), else the published number;
 * support hours only when set. Nothing is invented when a value is missing.
 */
export function FounderCard({
  whatsappLink: settingLink,
  whatsappLabel = PAYMENT.whatsapp.talk,
  hours,
  line,
  className,
  onWhatsapp,
  compact = false,
}: {
  /** One-row version next to the transfer details (phones). */
  compact?: boolean
  whatsappLink?: string | null
  whatsappLabel?: string
  hours?: string | null
  /** Override the default first-person line. */
  line?: string
  className?: string
  onWhatsapp?: () => void
}) {
  if (!FOUNDER_ON) return null
  const whatsappLink = settingLink ?? PUBLIC_WHATSAPP
  if (compact)
    return (
      <section aria-label={PAYMENT.founder.role} className={cn("flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4 shadow-card", className)}>
        {FOUNDER.photo ? <img src={FOUNDER.photo} alt={NAME} width={44} height={44} className="size-11 shrink-0 rounded-full object-cover ring-1 ring-border" /> : null}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            {NAME} <span className="font-normal text-muted-foreground">· {PAYMENT.founder.role}</span>
          </p>
          <p className="text-meta text-muted-foreground">{line ?? PAYMENT.founder.line}</p>
          {hours ? <p className="text-meta text-muted-foreground">{PAYMENT.founder.hours}: {hours}</p> : null}
        </div>
        {whatsappLink ? (
          <Button asChild variant="outline" className="max-sm:w-full">
            <a href={whatsappLink} target="_blank" rel="noopener noreferrer" data-cta="payment-whatsapp" onClick={onWhatsapp}>
              <MessageCircle aria-hidden className="text-success" /> {whatsappLabel}
            </a>
          </Button>
        ) : null}
      </section>
    )
  return (
    <section aria-label={PAYMENT.founder.role} className={cn("rounded-2xl border bg-card p-5 shadow-card", className)}>
      <div className="flex items-center gap-3.5">
        {FOUNDER.photo ? (
          <img src={FOUNDER.photo} alt={NAME} width={64} height={64} className="size-16 shrink-0 rounded-full object-cover ring-2 ring-card shadow-sm" />
        ) : null}
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{NAME}</p>
          <p className="text-meta text-muted-foreground">{PAYMENT.founder.role}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-foreground">{line ?? PAYMENT.founder.line}</p>
      {hours ? (
        <p className="mt-2 flex items-start gap-2 text-meta text-muted-foreground">
          <Clock className="mt-1 size-4 shrink-0" aria-hidden />
          <span>
            {PAYMENT.founder.hours}: {hours}
          </span>
        </p>
      ) : null}
      {whatsappLink ? (
        <Button asChild variant="outline" block className="mt-4">
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer" data-cta="payment-whatsapp" onClick={onWhatsapp}>
            <MessageCircle aria-hidden className="text-success" /> {whatsappLabel}
          </a>
        </Button>
      ) : null}
    </section>
  )
}

export const FOUNDER_NAME = NAME
