/**
 * Who runs the site — shown on the legal pages, contact page, About page and
 * footer, and checked by payment-gateway reviewers (Paymob). One place, so
 * every page shows the same identity.
 *
 * The site is operated by an INDIVIDUAL (no company yet). Fill every field
 * with your real details exactly as on your national ID / bank account before
 * applying (docs/PAYMOB_APPLICATION.md). Empty fields are hidden, never faked.
 */
export const BUSINESS = {
  /** Brand / trade name shown to customers. */
  tradeName: "جوميكسو",
  tradeNameEn: "Gomexo",
  /** Your full legal name, exactly as on your national ID (Arabic). */
  ownerName: "أدهم سليمان",
  /** Same name in English (as on your bank account, if it has one). */
  ownerNameEn: "Adham Soliman",
  /** Legal form shown on the site. */
  legalForm: "نشاط فردي (شخص طبيعي)",
  /** Support email customers and Paymob will use — a domain email looks most trustworthy. */
  email: "",
  /** Support phone in international format, e.g. "+20 10 0000 0000". */
  phone: "",
  /** WhatsApp number if different from phone (international format, digits only for the link). */
  whatsapp: "+20 155 874 1895",
  /** Mailing address: at least governorate + city; a full street address is better for review. */
  address: "",
  /** Support hours. */
  hours: "من الأحد للخميس، 10 الصبح لـ 6 المسا (بتوقيت القاهرة)",
  /** Tax registration number, if you have one (optional for an individual — add it once you register). */
  taxNumber: "",
  /** Published website domain (shown in the policies). */
  website: "",
} as const

/**
 * Refund terms (docs/PAYMOB_APPLICATION.md — "Decisions"). These are business
 * promises shown in /refund-policy and /terms; change them here only.
 */
export const REFUND_TERMS = {
  /** Within this many days of activation, the unused part of a package is refunded at its per-client price (nothing used = full refund). */
  unusedRefundDays: 30,
  /** How long we take to review a refund request. */
  reviewBusinessDays: 3,
  /** After approval: time for the money to reach the original payment method (cards depend on the issuing bank). */
  payoutBusinessDays: "7 لـ 14 يوم عمل",
} as const

/** "+20 10 0000 0000" → "201000000000" for wa.me / tel: links. */
export function digitsOnly(phone: string) {
  return phone.replace(/[^\d]/g, "")
}
