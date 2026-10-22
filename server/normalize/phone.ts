import { parsePhoneNumberFromString } from "libphonenumber-js/max"
import { toWesternDigits } from "./arabic"

export type PhoneKind = "MOBILE" | "FIXED_LINE" | "TOLL_FREE" | "SHORT_CODE" | "OTHER"

export interface NormalizedPhone {
  e164: string
  kind: PhoneKind
}

// Egyptian 5-digit commercial hotlines (e.g. 19xxx, 16xxx) are not E.164
// numbers; keep them as a distinct "short code" form.
const EG_HOTLINE = /^(1[5-9]\d{3})$/

/**
 * Normalize an Egyptian (or international) business phone to E.164.
 * Returns null for unparseable/invalid input. Never guesses.
 */
export function normalizeEgyptPhone(raw: string | null | undefined): NormalizedPhone | null {
  if (!raw) return null
  const cleaned = toWesternDigits(String(raw)).replace(/[^\d+]/g, "")
  if (!cleaned) return null
  if (EG_HOTLINE.test(cleaned)) return { e164: `EG-HOTLINE:${cleaned}`, kind: "SHORT_CODE" }

  let candidate = cleaned
  if (candidate.startsWith("00")) candidate = `+${candidate.slice(2)}`
  // "20 10x..." without plus
  if (!candidate.startsWith("+") && candidate.startsWith("20") && candidate.length >= 11) {
    candidate = `+${candidate}`
  }
  const parsed = parsePhoneNumberFromString(candidate, "EG")
  if (!parsed || !parsed.isValid()) return null
  const type = parsed.getType()
  const kind: PhoneKind =
    type === "MOBILE" ? "MOBILE"
      : type === "FIXED_LINE" ? "FIXED_LINE"
        : type === "TOLL_FREE" ? "TOLL_FREE"
          : type === "FIXED_LINE_OR_MOBILE" ? "MOBILE"
            : "OTHER"
  return { e164: parsed.number, kind }
}

/** Mask a phone for previews: keep country code + last 2 digits. */
export function maskPhone(e164: string): string {
  if (e164.startsWith("EG-HOTLINE:")) return "1••••"
  const digits = e164.replace(/\D/g, "")
  if (digits.length < 6) return "••••"
  return `+${digits.slice(0, 2)} ${"•".repeat(Math.max(0, digits.length - 4))}${digits.slice(-2)}`
}

export function displayPhone(e164: string): string {
  if (e164.startsWith("EG-HOTLINE:")) return e164.slice("EG-HOTLINE:".length)
  return e164
}
