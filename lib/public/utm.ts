/**
 * Campaign attribution (first-touch + last-touch) in a first-party cookie.
 * Captured on every marketing page; read on signup/orders in Phase 6.
 * Only marketing parameters are stored — never personal data.
 */
export const UTM_COOKIE = "gw_attr"
export const UTM_MAX_AGE_DAYS = 90

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"] as const
export type UtmKey = (typeof UTM_KEYS)[number]

export interface Touch {
  params: Partial<Record<UtmKey, string>>
  /** Landing path (no query string). */
  landing: string
  referrer: string | null
  at: string
}

export interface Attribution {
  v: 1
  first: Touch
  last: Touch
}

const clean = (s: string) => s.replace(/[^\w\-.~:/@ ]/g, "").slice(0, 120)

/** Marketing params from a query string; null when none are present. */
export function parseUtm(search: string): Touch["params"] | null {
  const qs = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  const out: Touch["params"] = {}
  for (const k of UTM_KEYS) {
    const v = qs.get(k)
    if (v && v.trim()) out[k] = clean(v.trim())
  }
  return Object.keys(out).length ? out : null
}

/** External referrer host only (same-site navigation isn't a touch). */
export function referrerHost(referrer: string | null | undefined, ownHost: string): string | null {
  if (!referrer) return null
  try {
    const host = new URL(referrer).hostname
    return host && host !== ownHost ? host.slice(0, 120) : null
  } catch {
    return null
  }
}

/**
 * Merge a new visit into stored attribution. First touch never changes once
 * set; last touch updates only when the visit carries campaign params or an
 * external referrer (plain internal navigation keeps the previous last touch).
 */
export function mergeAttribution(prev: Attribution | null, visit: { params: Touch["params"] | null; landing: string; referrer: string | null; at: Date }): Attribution | null {
  const meaningful = !!visit.params || !!visit.referrer
  if (!meaningful && prev) return prev
  const touch: Touch = { params: visit.params ?? {}, landing: visit.landing.slice(0, 200), referrer: visit.referrer, at: visit.at.toISOString() }
  if (!prev) return { v: 1, first: touch, last: touch }
  return { ...prev, last: touch }
}

export function serializeAttribution(a: Attribution) {
  return encodeURIComponent(JSON.stringify(a))
}

export function parseAttribution(raw: string | null | undefined): Attribution | null {
  if (!raw) return null
  try {
    const a = JSON.parse(decodeURIComponent(raw)) as Attribution
    return a && a.v === 1 && a.first && a.last ? a : null
  } catch {
    return null
  }
}

/** Browser-only: record this page view into the attribution cookie. */
export function captureAttribution(now = new Date()) {
  if (typeof document === "undefined") return null
  try {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(`${UTM_COOKIE}=`))?.slice(UTM_COOKIE.length + 1)
    const prev = parseAttribution(raw)
    const next = mergeAttribution(prev, {
      params: parseUtm(window.location.search),
      landing: window.location.pathname,
      referrer: referrerHost(document.referrer, window.location.hostname),
      at: now,
    })
    if (next && next !== prev) {
      const secure = window.location.protocol === "https:" ? "; Secure" : ""
      document.cookie = `${UTM_COOKIE}=${serializeAttribution(next)}; Path=/; Max-Age=${UTM_MAX_AGE_DAYS * 86400}; SameSite=Lax${secure}`
    }
    return next
  } catch {
    return null
  }
}
