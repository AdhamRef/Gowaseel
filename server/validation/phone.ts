import { parsePhoneNumberFromString } from "libphonenumber-js/max"

/**
 * Phone checks Gowasel can actually make. Syntax validation (libphonenumber
 * metadata) is NOT connectivity validation: nothing here dials, pings an
 * HLR, or asks WhatsApp. Those stay NOT_VERIFIED until a supported,
 * authorised method is integrated — and must never be claimed otherwise.
 */

export type LineType = "mobile" | "landline" | "hotline" | "unknown"

export interface PhoneCheck {
  e164: string
  /** Number plan validity only. DEMO = fixture number, not a real phone. */
  syntax: "VALID" | "INVALID" | "DEMO"
  /** Only set when the number plan says so unambiguously; otherwise unknown. */
  lineType: LineType
  connectivity: "NOT_VERIFIED" | "VERIFIED"
  whatsapp: "NOT_VERIFIED" | "VERIFIED"
  method: "number-plan"
  checkedAt: string
}

const HOTLINE_PREFIX = "EG-HOTLINE:"

export function checkPhone(stored: string, now = new Date()): PhoneCheck {
  const base = { e164: stored, connectivity: "NOT_VERIFIED" as const, whatsapp: "NOT_VERIFIED" as const, method: "number-plan" as const, checkedAt: now.toISOString() }
  if (stored.startsWith("DEMO-")) return { ...base, syntax: "DEMO", lineType: "unknown" }
  // Egyptian 5-digit commercial hotlines (19xxx/16xxx) are normalised to this form.
  if (stored.startsWith(HOTLINE_PREFIX)) {
    return { ...base, syntax: /^EG-HOTLINE:1[5-9]\d{3}$/.test(stored) ? "VALID" : "INVALID", lineType: "hotline" }
  }
  const parsed = parsePhoneNumberFromString(stored)
  if (!parsed || !parsed.isValid()) return { ...base, syntax: "INVALID", lineType: "unknown" }
  const type = parsed.getType()
  // FIXED_LINE_OR_MOBILE and anything else ambiguous stays unknown.
  const lineType: LineType = type === "MOBILE" ? "mobile" : type === "FIXED_LINE" ? "landline" : type === "TOLL_FREE" ? "hotline" : "unknown"
  return { ...base, syntax: "VALID", lineType }
}

export function checkPhones(phones: string[], now = new Date()): PhoneCheck[] {
  return [...new Set(phones)].map((p) => checkPhone(p, now))
}
