/**
 * Arabic text normalization for matching (NOT for display — always keep the
 * original display name). Handles alef/hamza/ya/ta-marbuta variants,
 * diacritics, tatweel, Arabic-Indic digits and common business prefixes.
 */

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g
const TATWEEL = /ـ/g

const ARABIC_INDIC_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
}

export function toWesternDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_INDIC_DIGITS[d] ?? d)
}

export function normalizeArabic(input: string): string {
  if (!input) return ""
  let s = input.normalize("NFKC")
  s = toWesternDigits(s)
  s = s.replace(DIACRITICS, "").replace(TATWEEL, "")
  s = s
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ئ/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ة/g, "ه")
    .replace(/گ/g, "ك")
    .replace(/ڤ/g, "ف")
  return s
}

// Generic words that should not drive name matching.
const STOP_WORDS = new Set([
  "شركه", "شركة", "مؤسسه", "مؤسسة", "مكتب", "محل", "معرض", "مطعم", "كافيه",
  "ال", "و", "للتجاره", "للتجارة", "for", "the", "and", "co", "company", "llc",
  "ltd", "inc", "est", "group", "egypt", "مصر",
])

/** Matching key: lowercase, Arabic-normalized, punctuation stripped. */
export function normalizeName(input: string): string {
  const s = normalizeArabic(input)
    .toLowerCase()
    .replace(/[‌-‏‪-‮]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
  return s
}

/** Tokens without generic business words and the Arabic definite article. */
export function nameTokens(input: string): string[] {
  return normalizeName(input)
    .split(" ")
    .map((t) => (t.length > 3 && t.startsWith("ال") ? t.slice(2) : t))
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
}

/** Jaccard similarity over name tokens (0..1). */
export function nameSimilarity(a: string, b: string): number {
  const ta = new Set(nameTokens(a))
  const tb = new Set(nameTokens(b))
  if (ta.size === 0 || tb.size === 0) return 0
  let inter = 0
  for (const t of ta) if (tb.has(t)) inter++
  return inter / (ta.size + tb.size - inter)
}
