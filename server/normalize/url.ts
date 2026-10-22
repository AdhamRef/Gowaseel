/**
 * Website/domain normalization. Social and directory hosts are NOT treated as
 * the business's own domain (many businesses share facebook.com).
 */

const SHARED_HOSTS = [
  "facebook.com", "fb.com", "instagram.com", "linkedin.com", "twitter.com", "x.com",
  "tiktok.com", "youtube.com", "wa.me", "whatsapp.com", "google.com", "goo.gl",
  "maps.app.goo.gl", "linktr.ee", "bit.ly", "t.me", "snapchat.com", "pinterest.com",
  "elmenus.com", "talabat.com", "olx.com.eg", "yellowpages.com.eg", "wixsite.com",
  "blogspot.com", "wordpress.com",
]

export function normalizeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  let s = String(raw).trim()
  if (!s) return null
  if (/^(javascript|data|file|mailto|tel):/i.test(s)) return null
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    if (!/^https?:$/.test(u.protocol)) return null
    if (!u.hostname.includes(".")) return null
    u.hash = ""
    // Strip tracking params.
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|ref$)/i.test(key)) u.searchParams.delete(key)
    }
    u.hostname = u.hostname.toLowerCase()
    let out = u.toString()
    if (out.endsWith("/") && u.pathname === "/" && !u.search) out = out.slice(0, -1)
    return out
  } catch {
    return null
  }
}

export function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "")
  } catch {
    return null
  }
}

export function isSharedHost(host: string): boolean {
  return SHARED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
}

/** Registrable-ish domain of the business's own website, or null. */
export function normalizeDomain(raw: string | null | undefined): string | null {
  const url = normalizeUrl(raw)
  if (!url) return null
  const host = hostOf(url)
  if (!host || isSharedHost(host)) return null
  return host
}

export function isSocialUrl(url: string): boolean {
  const host = hostOf(url)
  return !!host && isSharedHost(host)
}

const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i

export function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw) return null
  const s = String(raw).trim().toLowerCase().replace(/^mailto:/, "")
  return EMAIL_RE.test(s) ? s : null
}
