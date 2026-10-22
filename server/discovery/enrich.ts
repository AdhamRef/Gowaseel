import { prisma } from "../db"
import { safeGet } from "../net/safeFetch"
import { isSocialUrl, normalizeEmail, normalizeUrl, hostOf } from "../normalize/url"
import { logger } from "../logger"

/**
 * Optional enrichment (admin flag `enrichmentEnabled`, OFF by default):
 * fetch the business's OWN public homepage (robots.txt-aware, SSRF-safe,
 * rate-bounded) and extract publicly listed business contact channels
 * (mailto: links on the same domain, social profile links). Never infers
 * vacancies or decision-makers; never follows into private areas.
 */

export function isPathAllowedByRobots(robotsTxt: string, path: string): boolean {
  let applies = false
  const disallows: string[] = []
  const allows: string[] = []
  for (const line of robotsTxt.split(/\r?\n/)) {
    const [k, ...rest] = line.split(":")
    const key = k?.trim().toLowerCase()
    const val = rest.join(":").trim()
    if (key === "user-agent") applies = val === "*" || /gowasel/i.test(val)
    else if (applies && key === "disallow" && val) disallows.push(val)
    else if (applies && key === "allow" && val) allows.push(val)
  }
  const longest = (list: string[]) => list.filter((p) => path.startsWith(p)).reduce((m, p) => Math.max(m, p.length), -1)
  return longest(allows) >= longest(disallows)
}

export function extractContacts(html: string, siteHost: string) {
  const emails = new Set<string>()
  const socials = new Set<string>()
  for (const m of html.matchAll(/href\s*=\s*["']mailto:([^"'?]+)/gi)) {
    const e = normalizeEmail(decodeURIComponent(m[1]))
    // Only addresses on the business's own domain (avoids harvesting personal webmail).
    if (e && e.split("@")[1]?.endsWith(siteHost)) emails.add(e)
  }
  for (const m of html.matchAll(/href\s*=\s*["'](https?:\/\/[^"'\s]+)["']/gi)) {
    const u = normalizeUrl(m[1])
    if (u && isSocialUrl(u) && /(facebook|instagram|linkedin|x\.com|twitter|tiktok)\./i.test(u)) socials.add(u)
  }
  return { emails: [...emails].slice(0, 3), socialLinks: [...socials].slice(0, 5) }
}

export async function enrichBusinessWebsite(businessId: string, jobId: string, retentionDays: number) {
  const b = await prisma.business.findUnique({ where: { id: businessId } })
  if (!b?.website || b.isDemo || b.displayRestricted) return { enriched: false }
  const host = hostOf(b.website)
  if (!host) return { enriched: false }
  try {
    const origin = new URL(b.website).origin
    const robots = await safeGet(`${origin}/robots.txt`, { timeoutMs: 4000, maxBytes: 64_000 }).catch(() => null)
    if (robots && robots.status === 200 && !isPathAllowedByRobots(robots.body, "/")) return { enriched: false, reason: "robots" }
    const page = await safeGet(origin, { timeoutMs: 5000 })
    if (page.status !== 200 || !/html/i.test(page.contentType)) return { enriched: false }
    const found = extractContacts(page.body, host)
    const emails = [...new Set([...b.emails, ...found.emails])].slice(0, 5)
    const socialLinks = [...new Set([...b.socialLinks, ...found.socialLinks])].slice(0, 10)
    await prisma.business.update({ where: { id: businessId }, data: { emails, socialLinks } })
    const expiresAt = new Date(Date.now() + retentionDays * 86400_000)
    const evidence = [
      ...found.emails.map((value) => ({ field: "email", value })),
      ...found.socialLinks.map((value) => ({ field: "social", value })),
    ].map((x) => ({
      ...x, businessId, source: "website", sourceRef: origin, confidence: 0.8,
      permittedUses: ["DISPLAY", "EXPORT", "REUSE"], expiresAt, searchJobId: jobId,
      rightsNote: "publicly listed on the business's own website",
    }))
    if (evidence.length) await prisma.businessEvidence.createMany({ data: evidence })
    return { enriched: evidence.length > 0 }
  } catch (e) {
    logger.debug({ err: e instanceof Error ? e.message : e, businessId }, "enrichment skipped")
    return { enriched: false }
  }
}
