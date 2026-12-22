/**
 * Masking helpers for "real but protected" records (Direction B motif 3:
 * plan-reveal samples, locked states). Pure and server-safe: mask on the
 * server so the full value never reaches the browser.
 *
 *   maskPhone("01012345482")            → "010 •••• ••82"
 *   maskName("عيادة د. محمد للأسنان")    → "عيادة د. م•••• للأسنان"
 */
export const MASK = "•"

/** Egyptian mobile/landline → `010 •••• ••82` (first 3 and last 2 digits kept). */
export function maskPhone(raw: string | null | undefined): string {
  let d = String(raw ?? "").replace(/\D/g, "")
  if (d.startsWith("0020")) d = d.slice(2)
  if (d.startsWith("20") && d.length === 12) d = `0${d.slice(2)}`
  if (d.length < 6) return d ? `${d.slice(0, 1)}${MASK.repeat(Math.max(2, d.length - 1))}` : ""
  const head = d.slice(0, 3)
  const tail = d.slice(-2)
  const hidden = d.length - 5
  const first = Math.min(4, hidden)
  const rest = hidden - first
  return [head, MASK.repeat(first), `${MASK.repeat(rest)}${tail}`].join(" ")
}

/** Short titles and honorifics that identify nobody (kept as is). */
const KEEP = /^(د\.?|م\.?|أ\.?|ا\.|دكتور|مهندس|أستاذ|و|في|من|ل|لل|&|-|\d+)$/

/** Mask one word: keep its first letter (plus «ال» when present), then 4 dots. */
function maskWord(w: string): string {
  const chars = Array.from(w)
  const keep = w.startsWith("ال") && chars.length > 3 ? 3 : 1
  return `${chars.slice(0, keep).join("")}${MASK.repeat(4)}`
}

/**
 * Business name → the generic words stay readable, the identifying words are masked.
 * First word (the category: «عيادة», «مطعم», «شركة») and, for 3+ words, the last word stay;
 * every other word longer than 2 letters is masked.
 */
export function maskName(raw: string | null | undefined): string {
  const words = String(raw ?? "").trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ""
  if (words.length === 1) return maskWord(words[0])
  const lastKept = words.length >= 3 ? words.length - 1 : -1
  return words
    .map((w, i) => {
      if (i === 0 || i === lastKept) return w
      if (KEEP.test(w) || Array.from(w).length <= 2) return w
      return maskWord(w)
    })
    .join(" ")
}

/** Reference like `#GMX-•••4821` (last 4 kept). */
export function maskRef(raw: string | number, prefix = "GMX"): string {
  const s = String(raw).replace(/\s/g, "")
  return `#${prefix}-${MASK.repeat(3)}${s.slice(-4)}`
}

/** Email → `a•••@gmail.com`. */
export function maskEmail(raw: string | null | undefined): string {
  const s = String(raw ?? "")
  const at = s.indexOf("@")
  if (at < 1) return s ? `${s.slice(0, 1)}${MASK.repeat(3)}` : ""
  return `${s.slice(0, 1)}${MASK.repeat(3)}${s.slice(at)}`
}
