import { BUSINESS } from "@/content/business"
import { FOUNDER, PARTNERS, TESTIMONIALS, type Partner } from "@/content/social-proof"
import { MOCK_CONTACT, MOCK_FOUNDER, MOCK_PARTNERS, MOCK_REVIEWS } from "@/content/social-proof-mocks"
import { approvedTestimonials, type ReviewView } from "@/server/reviews/public"

export interface FounderView {
  name: string
  photo?: string
  quote: string
  audio?: { src: string; transcript: string }
  /** WhatsApp chat when a number is set, else the contact page. */
  href: string
  mock?: boolean
}

export interface ContactView {
  whatsapp?: { label: string; href: string }
  email?: { label: string; href: string }
  hours?: string
  city?: string
  mock?: boolean
}

export interface SocialProof {
  /** Preview mode is on (sample contact details too, with a banner). */
  preview: boolean
  founder: FounderView | null
  contact: ContactView | null
  reviews: ReviewView[]
  partners: (Partner & { mock?: boolean })[]
}

/** wa.me link from an international number ("+20 10 …" → https://wa.me/2010…). */
export function waLink(n: string): string {
  return `https://wa.me/${n.replace(/\D/g, "")}`
}

/**
 * Everything the landing page shows as social proof. Real entries always win.
 * Until they exist, labelled SAMPLES fill the gap for every visitor (owner
 * decision, Dec 21 2026): sample reviews, partner slots and the founder card,
 * each marked `mock` and rendered with a «نموذج» tag, never a purchase badge.
 * Contact details are never faked for visitors (a real person might call a
 * fake number): sample contact info appears only in preview mode.
 */
export async function getSocialProof(preview: boolean): Promise<SocialProof> {
  const real: ReviewView[] = [...TESTIMONIALS, ...(await approvedTestimonials())]
  const reviews = real.length ? real : MOCK_REVIEWS.map((r) => ({ ...r, verified: false, mock: true, audio: preview ? r.audio : undefined }))
  const partners = PARTNERS.length ? PARTNERS : MOCK_PARTNERS.map((p) => ({ ...p, mock: true }))

  const wa = BUSINESS.whatsapp || BUSINESS.phone
  const realContact: ContactView | null =
    wa || BUSINESS.email
      ? {
          whatsapp: wa ? { label: wa, href: waLink(wa) } : undefined,
          email: BUSINESS.email ? { label: BUSINESS.email, href: `mailto:${BUSINESS.email}` } : undefined,
          hours: BUSINESS.hours || undefined,
        }
      : null
  const contact: ContactView | null =
    realContact ??
    (preview
      ? {
          whatsapp: { label: MOCK_CONTACT.whatsapp, href: "/contact" },
          email: { label: MOCK_CONTACT.email, href: "/contact" },
          hours: BUSINESS.hours || undefined,
          city: MOCK_CONTACT.city,
          mock: true,
        }
      : null)

  const founder: FounderView | null =
    FOUNDER.enabled && BUSINESS.ownerName
      ? { name: BUSINESS.ownerName, photo: FOUNDER.photo, quote: FOUNDER.quote, audio: FOUNDER.audio, href: wa ? waLink(wa) : "/contact" }
      : { name: MOCK_FOUNDER.name, photo: MOCK_FOUNDER.photo, quote: FOUNDER.quote, href: "/contact", mock: true }

  return { preview, founder, contact, reviews, partners }
}
