import { parsePhoneNumberFromString } from "libphonenumber-js/max"
import { PAYMENT } from "@/content/copy/payment"

/**
 * WhatsApp helpers (Phase 1). Pure and safe for client and server.
 * Nothing here SENDS a message: every link opens WhatsApp with a prefilled
 * text that a human reviews and sends (there is no WhatsApp API integration).
 */

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩"
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹"

function westernDigits(s: string) {
  return s.replace(/[٠-٩۰-۹]/g, (d) => String(AR_DIGITS.indexOf(d) >= 0 ? AR_DIGITS.indexOf(d) : FA_DIGITS.indexOf(d)))
}

/**
 * An Egyptian MOBILE number (010/011/012/015) → E.164 "+201XXXXXXXXX".
 * Accepts "01012345678", "+20 10 1234 5678", "00201012345678", "201012345678"
 * and Arabic-Indic digits. Returns null for anything else (landlines, hotlines,
 * foreign numbers) — WhatsApp reminders are only for Egyptian mobiles.
 */
export function normalizeEgyptMobile(raw: string | null | undefined): string | null {
  if (!raw) return null
  let s = westernDigits(String(raw)).replace(/[^\d+]/g, "")
  if (!s) return null
  if (s.startsWith("00")) s = `+${s.slice(2)}`
  if (!s.startsWith("+") && s.startsWith("20") && s.length === 12) s = `+${s}`
  const parsed = parsePhoneNumberFromString(s, "EG")
  if (!parsed || !parsed.isValid() || parsed.country !== "EG") return null
  const type = parsed.getType()
  if (type !== "MOBILE" && type !== "FIXED_LINE_OR_MOBILE") return null
  return /^\+201[0125]\d{8}$/.test(parsed.number) ? parsed.number : null
}

/** Digits only, for wa.me ("+20 10 …" → "2010…"). Returns null when it can't be a phone number. */
export function waDigits(phone: string | null | undefined): string | null {
  const d = westernDigits(phone ?? "").replace(/\D/g, "")
  return d.length >= 8 && d.length <= 15 ? d : null
}

/** https://wa.me/<digits>?text=<encoded>. Null when the number is missing/invalid (→ hide the button). */
export function waMeLink(phone: string | null | undefined, text?: string | null): string | null {
  const d = waDigits(phone)
  if (!d) return null
  const t = text?.trim()
  return `https://wa.me/${d}${t ? `?text=${encodeURIComponent(t)}` : ""}`
}

/** «010 •••• ••82» — display mask for an Egyptian mobile (E.164 or local). Never returns the full number. */
export function maskEgyptMobile(phone: string | null | undefined): string | null {
  const d = waDigits(phone)
  if (!d) return null
  const local = d.startsWith("20") && d.length === 12 ? `0${d.slice(2)}` : d
  if (local.length < 6) return "•••• ••"
  return `${local.slice(0, 3)} •••• ••${local.slice(-2)}`
}

/** 79900 → «799 جنيه». */
export function egpText(amountMinor: number) {
  return PAYMENT.wa.amount(Math.round(amountMinor / 100).toLocaleString("en-US"))
}

const firstName = (name?: string | null) => name?.trim().split(/\s+/)[0] || null

/** Buyer → business: "I sent the transfer for order GW-…". */
export function buyerProofMessage(o: { reference: string; amountMinor: number }) {
  return PAYMENT.wa.buyerProof(o.reference, egpText(o.amountMinor))
}

/** Admin → buyer: order created but no transfer yet. */
export function adminUnpaidFollowUpMessage(o: { reference: string; amountMinor: number; name?: string | null }) {
  return PAYMENT.wa.unpaidFollowUp(PAYMENT.wa.hi(firstName(o.name)), o.reference, egpText(o.amountMinor))
}

/** Admin → buyer: proof received, under review. */
export function adminProofReceivedMessage(o: { reference: string; name?: string | null }) {
  return PAYMENT.wa.proofReceived(PAYMENT.wa.hi(firstName(o.name)), o.reference)
}

/** Admin → buyer: payment confirmed, campaign running. */
export function adminCampaignReadyMessage(o: { reference: string; name?: string | null }) {
  return PAYMENT.wa.campaignReady(PAYMENT.wa.hi(firstName(o.name)), o.reference)
}
