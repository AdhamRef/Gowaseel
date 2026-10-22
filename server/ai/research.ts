import { prisma } from "../db"
import { safeGet } from "../net/safeFetch"
import { hostOf } from "../normalize/url"
import { extractContacts, isPathAllowedByRobots } from "../discovery/enrich"
import { logger } from "../logger"
import type { ResearchFact } from "./prompt"

/**
 * Deep research (quota-controlled, per campaign): read the business's OWN
 * public homepage and at most one same-site contact/about page. Extracts the
 * page title, meta description and a few headings for the AI, plus publicly
 * listed same-domain emails and social links. robots.txt-aware, SSRF-safe,
 * never crawls further.
 */

export const RESEARCH_SOURCE = "website_research"

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
}

function clean(s: string | undefined | null, max: number) {
  if (!s) return null
  const t = decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()
  return t ? t.slice(0, max) : null
}

export function extractPageFacts(html: string, url: string): ResearchFact {
  const title = clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 160)
  const description = clean(
    html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)?.[1] ??
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i)?.[1] ??
      html.match(/<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']*)["']/i)?.[1],
    300,
  )
  const snippets: string[] = []
  for (const m of html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)) {
    const t = clean(m[1], 140)
    if (t && t.length > 3 && !snippets.includes(t)) snippets.push(t)
    if (snippets.length >= 6) break
  }
  return { url, title, description, snippets }
}

/** Same-origin contact/about link, if the homepage has one. */
export function findContactPage(html: string, origin: string): string | null {
  for (const m of html.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const label = `${m[1]} ${m[2]}`.toLowerCase()
    if (!/(contact|about|تواصل|اتصل|من نحن|عن الشركة)/.test(label)) continue
    try {
      const u = new URL(m[1], origin)
      if (u.origin === origin && u.pathname !== "/") return u.toString()
    } catch {
      /* ignore malformed links */
    }
  }
  return null
}

export interface ResearchOutcome {
  researched: boolean
  facts: ResearchFact[]
  reason?: string
}

/** Facts already gathered for this business in this campaign (idempotent resume). */
export async function loadResearchFacts(businessId: string, jobId: string): Promise<ResearchFact[] | null> {
  const rows = await prisma.businessEvidence.findMany({ where: { businessId, searchJobId: jobId, source: RESEARCH_SOURCE, field: "research" } })
  if (!rows.length) return null
  return rows.flatMap((r) => {
    try {
      const f = JSON.parse(r.value ?? "") as ResearchFact
      return f.title || f.description || f.snippets?.length ? [f] : []
    } catch {
      return []
    }
  })
}

export async function researchBusiness(businessId: string, jobId: string, retentionDays: number): Promise<ResearchOutcome> {
  const prior = await loadResearchFacts(businessId, jobId)
  if (prior) return { researched: prior.length > 0, facts: prior }
  const b = await prisma.business.findUnique({ where: { id: businessId } })
  if (!b?.website || b.isDemo || b.displayRestricted) return { researched: false, facts: [], reason: "no_website" }
  const host = hostOf(b.website)
  if (!host) return { researched: false, facts: [], reason: "bad_url" }
  try {
    const origin = new URL(b.website).origin
    const robots = await safeGet(`${origin}/robots.txt`, { timeoutMs: 4000, maxBytes: 64_000 }).catch(() => null)
    const allowed = (path: string) => !(robots && robots.status === 200 && !isPathAllowedByRobots(robots.body, path))
    if (!allowed("/")) return { researched: false, facts: [], reason: "robots" }
    const home = await safeGet(origin, { timeoutMs: 6000, maxBytes: 600_000 })
    if (home.status !== 200 || !/html/i.test(home.contentType)) return { researched: false, facts: [], reason: `http_${home.status}` }
    const facts = [extractPageFacts(home.body, origin)]
    const contacts = extractContacts(home.body, host)
    const contactUrl = findContactPage(home.body, origin)
    if (contactUrl && allowed(new URL(contactUrl).pathname)) {
      const page = await safeGet(contactUrl, { timeoutMs: 5000, maxBytes: 400_000 }).catch(() => null)
      if (page?.status === 200 && /html/i.test(page.contentType)) {
        facts.push(extractPageFacts(page.body, contactUrl))
        const more = extractContacts(page.body, host)
        contacts.emails.push(...more.emails)
        contacts.socialLinks.push(...more.socialLinks)
      }
    }
    const useful = facts.filter((f) => f.title || f.description || f.snippets.length)
    const expiresAt = new Date(Date.now() + retentionDays * 86400_000)
    const base = { businessId, source: RESEARCH_SOURCE, confidence: 0.8, permittedUses: ["DISPLAY", "EXPORT"], expiresAt, searchJobId: jobId, rightsNote: "publicly shown on the business's own website" }
    const emails = [...new Set(contacts.emails)].filter((e) => !b.emails.includes(e))
    const socials = [...new Set(contacts.socialLinks)].filter((s) => !b.socialLinks.includes(s))
    await prisma.businessEvidence.createMany({
      data: [
        // Always write the marker row so a resumed job does not refetch.
        ...(useful.length ? useful : [{ url: origin, title: null, description: null, snippets: [] }]).map((f) => ({ ...base, field: "research", value: JSON.stringify(f), sourceRef: f.url })),
        ...emails.map((value) => ({ ...base, field: "email", value, sourceRef: origin })),
        ...socials.map((value) => ({ ...base, field: "social", value, sourceRef: origin })),
      ],
    })
    if (emails.length || socials.length) {
      await prisma.business.update({
        where: { id: businessId },
        data: { emails: [...b.emails, ...emails].slice(0, 5), socialLinks: [...b.socialLinks, ...socials].slice(0, 10) },
      })
    }
    return { researched: useful.length > 0, facts: useful }
  } catch (e) {
    logger.debug({ err: e instanceof Error ? e.message : e, businessId }, "research skipped")
    return { researched: false, facts: [], reason: "fetch_failed" }
  }
}
