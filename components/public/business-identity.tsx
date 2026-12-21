import { Clock, Globe, Mail, MapPin, MessageCircle, Phone, User } from "lucide-react"
import type { ReactNode } from "react"
import { BUSINESS, digitsOnly } from "@/content/business"
import { cn } from "@/lib/utils"

const link = "font-medium text-foreground underline decoration-white/25 underline-offset-4 hover:decoration-foreground"

/**
 * Who runs the site and how to reach them (content/business.ts). Shown on the
 * About, Contact and legal pages. Fields left empty are simply not shown.
 */
export function BusinessIdentity({ className, compact = false }: { className?: string; compact?: boolean }) {
  const rows: { icon: ReactNode; label: string; value: ReactNode }[] = []
  if (BUSINESS.ownerName) rows.push({ icon: <User />, label: "صاحب النشاط", value: `${BUSINESS.ownerName}${BUSINESS.ownerNameEn ? ` (${BUSINESS.ownerNameEn})` : ""} — ${BUSINESS.legalForm}` })
  if (BUSINESS.email) rows.push({ icon: <Mail />, label: "الإيميل", value: <a href={`mailto:${BUSINESS.email}`} dir="ltr" className={link}>{BUSINESS.email}</a> })
  if (BUSINESS.phone) rows.push({ icon: <Phone />, label: "التليفون", value: <a href={`tel:+${digitsOnly(BUSINESS.phone)}`} dir="ltr" className={link}>{BUSINESS.phone}</a> })
  if (BUSINESS.whatsapp) rows.push({ icon: <MessageCircle />, label: "واتساب", value: <a href={`https://wa.me/${digitsOnly(BUSINESS.whatsapp)}`} target="_blank" rel="noopener noreferrer" dir="ltr" className={link}>{BUSINESS.whatsapp}</a> })
  if (BUSINESS.address) rows.push({ icon: <MapPin />, label: "العنوان", value: BUSINESS.address })
  if (!compact && BUSINESS.hours) rows.push({ icon: <Clock />, label: "مواعيد الدعم", value: BUSINESS.hours })
  if (!compact && BUSINESS.website) rows.push({ icon: <Globe />, label: "الموقع", value: <span dir="ltr">{BUSINESS.website}</span> })
  if (!compact && BUSINESS.taxNumber) rows.push({ icon: <User />, label: "رقم التسجيل الضريبي", value: <span dir="ltr">{BUSINESS.taxNumber}</span> })
  if (!rows.length) return null
  return (
    <dl className={cn("grid gap-3 rounded-xl border border-white/[0.07] bg-card p-5 text-sm shadow-mk-card", className)}>
      {rows.map((r) => (
        <div key={r.label} className="flex items-start gap-3">
          <span className="mt-0.5 text-muted-foreground [&_svg]:h-4 [&_svg]:w-4" aria-hidden>
            {r.icon}
          </span>
          <dt className="w-28 shrink-0 text-muted-foreground">{r.label}</dt>
          <dd className="min-w-0 font-medium text-foreground">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}
