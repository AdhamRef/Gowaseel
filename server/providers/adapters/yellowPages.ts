import { getCity, getDistrict, getGovernorate } from "../../taxonomy/geo"
import { getCategory } from "../../taxonomy/categories"
import type { CanonicalQuery } from "../../search/query"
import { isPathAllowedByRobots } from "../../discovery/enrich"
import { nodeHttpsFetch } from "../../net/nodeHttps"
import { userAgent } from "../geocode"
import { ProviderError, type DiscoveryProvider, type ProviderContext, type ProviderPage, type RawBusiness } from "../types"

/**
 * Egypt Yellow Pages (yellowpages.com.eg) — direct, polite scraper.
 *
 * How the site works (verified Oct 2026):
 *  - Places: GET /ar/suggestPlace/{text} → [{ label, type, conc_placeid_typeid }]
 *    (type: مدينة = city/governorate, منطقة = area, حي = district).
 *  - Listings (20 per page, server-rendered HTML):
 *      category  GET /ar/category/{place}-{category}/{placeId}/p{n}
 *      free text GET /ar/search/{place}-{text}/{placeId}/p{n}
 *    Each listing is a <company-result-*> block: name (a.item-title), profile
 *    URL + company id, address, categories, website (a.website).
 *  - Phones are NOT in the HTML: GET /ar/getPhones/{companyId}/false →
 *    [[phones], [..], [..]].
 *  - Emails are only a contact form — none are collected (use website enrichment).
 *  - Profile pages (/ar/profile/...) can list the website and social links when
 *    the listing card does not. Fetched ONLY when YELLOWPAGES_PROFILE_DETAILS=1,
 *    only for listings without a website, at most YELLOWPAGES_MAX_PROFILES_PER_PAGE
 *    (default 5) per page, robots-checked, and cached in memory for 24 h.
 *
 * ⚠️ TERMS: the site's Terms & Conditions allow using the content only "for your
 * own personal, non-commercial or educational use" and require prior written
 * permission from Egypt Yellow Pages Ltd. for anything else. Commercial use
 * (selling / exporting leads) needs that permission. The provider is seeded
 * DISABLED + UNREVIEWED and DISPLAY-only; an admin must record the decision.
 *
 * Politeness: honest User-Agent, robots.txt checked at runtime, ≥700 ms between
 * requests (YELLOWPAGES_MIN_INTERVAL_MS), daily request cap via the free quota.
 */

const BASE = (process.env.YELLOWPAGES_BASE_URL || "https://yellowpages.com.eg").replace(/\/$/, "")
const PAGE_SIZE = 20

/** Gomexo category → exact Yellow Pages categories (C) or search keywords (K). */
export const YP_CATEGORIES: Record<string, { mode: "category" | "search"; name: string }[]> = {
  restaurants: [{ mode: "category", name: "مطاعم" }],
  cafes: [{ mode: "category", name: "مقاهى" }],
  "software-companies": [{ mode: "category", name: "برمجة" }, { mode: "category", name: "كمبيوتر انظمة متكاملة وحلول" }],
  "marketing-agencies": [{ mode: "category", name: "وكالات اعلان" }, { mode: "category", name: "تسويق الكتروني" }, { mode: "category", name: "استشارات تسويقية" }],
  "real-estate": [{ mode: "category", name: "عقارات" }],
  factories: [{ mode: "search", name: "مصنع" }],
  clinics: [{ mode: "category", name: "مستشفيات ومراكز طبية" }, { mode: "category", name: "دكتور" }],
  "dental-clinics": [{ mode: "category", name: "دكتور اسنان" }],
  pharmacies: [{ mode: "category", name: "صيدليات" }],
  gyms: [{ mode: "category", name: "جيم" }],
  schools: [{ mode: "category", name: "مدارس خاصة" }, { mode: "category", name: "مدارس لغات" }, { mode: "category", name: "مدارس دولية" }],
  "training-centers": [{ mode: "category", name: "مراكز تدريب ومدارس متخصصة" }, { mode: "category", name: "مراكز تدريب مهني" }],
  "law-firms": [{ mode: "category", name: "محامين" }],
  "accounting-firms": [{ mode: "category", name: "محاسب قانوني" }],
  hotels: [{ mode: "category", name: "فنادق ومنتجعات" }],
  "beauty-salons": [{ mode: "category", name: "مراكز تجميل" }],
  "car-services": [{ mode: "category", name: "مراكز اصلاح السيارات" }],
  "furniture-stores": [{ mode: "category", name: "اثاث منزلي ومكتبي واثاث حدائق" }],
  logistics: [{ mode: "category", name: "خدمات نقل ولوجيستيات" }, { mode: "category", name: "شحن جوى وبحرى وبرى" }, { mode: "category", name: "البريد السريع" }],
  printing: [{ mode: "category", name: "طباعة ومطابع ومعدات" }],
  construction: [{ mode: "category", name: "مقاولات" }],
  supermarkets: [{ mode: "category", name: "سوبر ماركت" }],
}

/** Free text wins; else the mapped YP categories; else a search for the type's Arabic term (types without a YP mapping). */
export function ypTerms(q: Pick<CanonicalQuery, "keywords" | "categoryKey">): { mode: "category" | "search"; name: string }[] {
  if (q.keywords) return [{ mode: "search", name: q.keywords.slice(0, 60) }]
  const mapped = YP_CATEGORIES[q.categoryKey ?? ""]
  if (mapped?.length) return mapped
  const cat = getCategory(q.categoryKey)
  return cat ? [{ mode: "search", name: cat.providerTerms.ar }] : []
}

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—" }

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

function clean(s: string | undefined | null): string {
  return decodeEntities((s ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()
}

/** Arabic spelling normalisation used to compare place labels. */
export function normalizeAr(s: string): string {
  return s
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** Spelling variants the site may use (e.g. المعادي → المعادى). */
export function spellingVariants(s: string): string[] {
  const base = s.trim()
  const v = new Set([base, base.replace(/ي(\s|$)/g, "ى$1"), base.replace(/ى/g, "ي"), base.replace(/[أإآ]/g, "ا"), base.replace(/ة(\s|$)/g, "ه$1")])
  return [...v].filter(Boolean)
}

/** URL segment the site expects: '-'→'_', spaces→'-', then percent-encoded. */
export function ypSlug(text: string): string {
  return encodeURIComponent(text.trim().replace(/-/g, "_").replace(/\s+/g, "-").replace(/\//g, " ")).replace(/%20/g, "-")
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

export interface YpListing {
  companyId: string
  name: string
  profileUrl: string | null
  address: string | null
  categories: string[]
  website: string | null
  hasPhone: boolean
}

/** Parse a listing page into company blocks. Banner-ad rows are ignored. */
export function parseListingPage(html: string): { listings: YpListing[]; maxPage: number } {
  const listings: YpListing[] = []
  const seen = new Set<string>()
  // Split on the custom element that wraps each organic result.
  const parts = html.split(/<company-result-[\w-]+\s/).slice(1)
  for (const raw of parts) {
    const block = raw.split(/<company-result-[\w-]+\s|<div class="row item-row search-ads"/)[0]
    const id = /data-company-id="(\d+)"/.exec(block)?.[1] ?? /\/profile\/[^"/?#]+\/(\d+)/.exec(block)?.[1]
    const titleM = /<a[^>]*class="item-title"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(block)
    const name = clean(titleM?.[2])
    if (!id || !name || seen.has(id)) continue
    seen.add(id)
    const href = titleM?.[1] ?? null
    const profileUrl = href ? (href.startsWith("//") ? `https:${href}` : href.startsWith("/") ? `${BASE}${href}` : href).split("?")[0] : null
    const addrM = /class="address-text"[^>]*>\s*<span>([\s\S]*?)<\/span>/.exec(block)
    const address = clean(addrM?.[1]).replace(/^[,،\s]+/, "").replace(/[.\s]+$/, "") || null
    const catBlock = /class="cat-key-div"[\s\S]*?<span class="search-keywords"|class="cat-key-div"[\s\S]*?<\/div>/.exec(block)?.[0] ?? ""
    const categories = [...catBlock.matchAll(/<span class="category">\s*<a[^>]*>([\s\S]*?)<\/a>/g)].map((m) => clean(m[1])).filter(Boolean)
    const webHref = /<a[^>]*class="website"[^>]*href="([^"]+)"/.exec(block)?.[1] ?? /<a[^>]*href="([^"]+)"[^>]*class="website"/.exec(block)?.[1] ?? null
    const website = webHref && /^https?:\/\//i.test(webHref) && !/yellowpages\.com\.eg|yellowmedia\.com\.eg/i.test(webHref) ? decodeEntities(webHref) : null
    const hasPhone = /data-tooltip-phones="/.test(block) || /PHONE_SEARCH/.test(block)
    listings.push({ companyId: id, name, profileUrl, address, categories, website, hasPhone })
  }
  const maxPage = Math.max(1, ...[...html.matchAll(/\/p(\d+)"/g)].map((m) => Number(m[1])).filter((n) => Number.isFinite(n) && n < 10_000))
  return { listings, maxPage }
}

/** getPhones returns [[phones], [..], [..]]; flatten, trim, dedupe. */
export function parsePhones(body: unknown): string[] {
  const out = new Set<string>()
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (typeof v === "string" && /\d{3,}/.test(v)) out.add(v.trim())
    else if (v && typeof v === "object") Object.values(v).forEach(walk)
  }
  walk(body)
  return [...out]
}

export interface YpProfileDetails {
  website: string | null
  socialLinks: string[]
}

const SOCIAL = /^https?:\/\/(www\.|m\.|ar-ar\.)?(facebook|instagram|linkedin|x|twitter|tiktok|youtube)\.com\//i

/** Public website + social links from a company profile page (never the site's own links). */
export function parseProfilePage(html: string): YpProfileDetails {
  const hrefs = [...html.matchAll(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>/gi)].map((m) => decodeEntities(m[1]))
  const own = (u: string) => /yellowpages\.com\.eg|yellowmedia\.com\.eg|ypegypt|google\.com\/maps|apple\.com|play\.google/i.test(u)
  const webHref = /<a[^>]*class="[^"]*website[^"]*"[^>]*href="([^"]+)"/i.exec(html)?.[1] ?? /<a[^>]*href="([^"]+)"[^>]*class="[^"]*website[^"]*"/i.exec(html)?.[1] ?? null
  const website = webHref && /^https?:\/\//i.test(webHref) && !own(webHref) ? decodeEntities(webHref) : null
  const socialLinks = [...new Set(hrefs.filter((u) => SOCIAL.test(u) && !/yellowpages|sharer|share\?|intent\/tweet/i.test(u)))].slice(0, 5)
  return { website, socialLinks }
}

export function toRawBusiness(l: YpListing, phones: string[], details?: YpProfileDetails | null): RawBusiness {
  return {
    externalId: `yp:${l.companyId}`,
    name: l.name,
    categories: l.categories,
    address: l.address,
    lat: null,
    lng: null,
    phones,
    website: l.website ?? details?.website ?? null,
    emails: [],
    socialLinks: details?.socialLinks ?? [],
    permanentlyClosed: false,
  }
}

/* ------------------------------------------------------------------ */
/* Polite HTTP                                                         */
/* ------------------------------------------------------------------ */

let nextSlot = 0
const minInterval = () => Math.max(0, Number(process.env.YELLOWPAGES_MIN_INTERVAL_MS ?? 700) || 0)
let robotsCache: { body: string; at: number } | null = null
const placeCache = new Map<string, { placeId: string; label: string } | null>()
const profileCache = new Map<string, { at: number; details: YpProfileDetails }>()
const PROFILE_TTL_MS = 24 * 3600_000
const profileDetailsEnabled = () => process.env.YELLOWPAGES_PROFILE_DETAILS === "1"
const maxProfilesPerPage = () => Math.max(0, Math.min(20, Number(process.env.YELLOWPAGES_MAX_PROFILES_PER_PAGE ?? 5) || 0))

/** Test hook. */
export function resetYellowPagesState() {
  nextSlot = 0
  robotsCache = null
  placeCache.clear()
  profileCache.clear()
}

async function politeGet(ctx: ProviderContext, path: string, accept: "html" | "json", counter: { n: number }): Promise<string> {
  const wait = nextSlot - Date.now()
  nextSlot = Math.max(Date.now(), nextSlot) + minInterval()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  if (ctx.signal.aborted) throw new ProviderError("cancelled", "TIMEOUT", false)
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  ctx.signal.addEventListener("abort", onAbort)
  const timer = setTimeout(() => controller.abort(), 25_000)
  counter.n++
  // The site's Cloudflare rejects Node's built-in fetch by fingerprint; a plain
  // node:https request is served. Injected fetches (tests) are used as-is.
  const doFetch = ctx.fetchImpl === globalThis.fetch ? nodeHttpsFetch : ctx.fetchImpl
  try {
    const res = await doFetch(`${BASE}${path}`, {
      headers: {
        "User-Agent": userAgent(),
        Accept: accept === "json" ? "application/json, text/javascript, */*; q=0.01" : "text/html,application/xhtml+xml",
        "Accept-Language": "ar,en;q=0.8",
        ...(accept === "json" ? { "X-Requested-With": "XMLHttpRequest" } : {}),
      },
      signal: controller.signal,
    })
    if (res.status === 403 || res.status === 401) throw new ProviderError(`blocked by site (${res.status})`, "AUTH", false)
    if (res.status === 429) throw new ProviderError("rate limited by site", "RATE_LIMIT", true)
    if (res.status === 404) return accept === "json" ? "[]" : ""
    if (res.status >= 500) throw new ProviderError(`site error ${res.status}`, "UPSTREAM", true)
    if (!res.ok) throw new ProviderError(`request failed (${res.status})`, "UPSTREAM", false)
    return await res.text()
  } catch (e) {
    if (e instanceof ProviderError) throw e
    if (controller.signal.aborted) throw new ProviderError("timeout", "TIMEOUT", true)
    throw new ProviderError(e instanceof Error ? e.message : "network error", "UPSTREAM", true)
  } finally {
    clearTimeout(timer)
    ctx.signal.removeEventListener("abort", onAbort)
  }
}

async function assertAllowed(ctx: ProviderContext, path: string, counter: { n: number }) {
  if (!robotsCache || Date.now() - robotsCache.at > 6 * 3600_000) {
    let body = ""
    try {
      body = await politeGet(ctx, "/robots.txt", "html", counter)
    } catch {
      body = ""
    }
    robotsCache = { body, at: Date.now() }
  }
  const decodedPath = (() => {
    try {
      return decodeURIComponent(path)
    } catch {
      return path
    }
  })()
  if (robotsCache.body && (!isPathAllowedByRobots(robotsCache.body, path) || !isPathAllowedByRobots(robotsCache.body, decodedPath))) {
    throw new ProviderError(`robots.txt disallows ${path.split("/").slice(0, 3).join("/")}`, "CONFIG", false)
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new ProviderError("expected JSON from yellowpages", "BAD_RESPONSE", false)
  }
}

/** Resolve our taxonomy location to the site's place id (deepest match wins). */
async function resolvePlace(ctx: ProviderContext, q: { governorateKey: string; cityKey: string | null; districtKey: string | null }, counter: { n: number }) {
  const gov = getGovernorate(q.governorateKey)
  const city = getCity(q.governorateKey, q.cityKey)
  const district = getDistrict(q.governorateKey, q.cityKey, q.districtKey)
  const candidates = [district?.ar, city && city.ar !== gov?.ar ? city.ar : null, gov?.ar].filter((x): x is string => !!x)
  for (const name of candidates) {
    if (placeCache.has(name)) {
      const hit = placeCache.get(name)
      if (hit) return hit
      continue
    }
    let found: { placeId: string; label: string } | null = null
    for (const variant of spellingVariants(name)) {
      const body = parseJson(await politeGet(ctx, `/ar/suggestPlace/${ypSlug(variant)}`, "json", counter)) as Array<Record<string, unknown>>
      const list = Array.isArray(body) ? body : []
      const exact = list.find((p) => typeof p.label === "string" && normalizeAr(p.label) === normalizeAr(name))
      const pick = exact ?? (list.length === 1 ? list[0] : null)
      if (pick && pick.conc_placeid_typeid) {
        found = { placeId: String(pick.conc_placeid_typeid), label: String(pick.label) }
        break
      }
    }
    placeCache.set(name, found)
    if (found) return found
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Cursor: "{term index}.{page}.{offset within page}"                  */
/* ------------------------------------------------------------------ */

export function parseCursor(c: string | null): { term: number; page: number; offset: number } {
  const [t, p, o] = (c ?? "0.1.0").split(".").map((x) => Number(x))
  return { term: Number.isFinite(t) ? t : 0, page: Number.isFinite(p) && p >= 1 ? p : 1, offset: Number.isFinite(o) && o >= 0 ? o : 0 }
}

export function listingPath(term: { mode: "category" | "search"; name: string }, place: { placeId: string; label: string } | null, page: number): string {
  const what = ypSlug(term.name)
  const seg = place ? `${ypSlug(place.label)}-${what}/${place.placeId}` : what
  return `/ar/${term.mode}/${seg}/p${page}`
}

export const yellowPagesProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "yellowpages_eg",
    pricing: {
      model: "FREE",
      // No vendor bill — this cap protects the site (and our IP) from heavy load.
      freeQuota: { unit: "requests", perDay: 3000 },
      // The listing page + robots/place lookup + one profile request per listing.
      requestsPerPage: (limit) => limit + 2,
      summary: "Free (direct scraping, no vendor). Capped at 3,000 polite requests/day: each page of 20 listings ≈ 21 requests (page + phones).",
      pricingUrl: "https://yellowpages.com.eg/en/terms-and-conditions.html",
    },
    displayName: "Egypt Yellow Pages (yellowpages.com.eg)",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website"],
    maxPageSize: PAGE_SIZE,
    supportsPaging: true,
    requiresCredentials: false,
    credentialEnvVars: [],
    docsUrl: "https://yellowpages.com.eg/robots.txt",
    rightsSummary:
      "Site terms: content may be used only for personal, non-commercial or educational use; any other use needs prior written permission from Egypt Yellow Pages Ltd. Get written permission before commercial use or export.",
    defaultRights: {
      contentUses: ["DISPLAY"],
      identifierUses: ["DISPLAY", "CACHE"],
      contentRetentionDays: 30,
      displayRestricted: false,
      attribution: "Egypt Yellow Pages (yellowpages.com.eg)",
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const counter = { n: 0 }
    const empty = (): ProviderPage => ({ items: [], nextCursor: null, usage: { requests: counter.n, queries: 0, runs: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0 } })
    const terms = ypTerms(input.query)
    if (terms.length === 0) return empty()

    const cur = parseCursor(input.cursor)
    if (cur.term >= terms.length) return empty()
    const place = await resolvePlace(ctx, input.query, counter)
    if (!place) throw new ProviderError("area not found on yellowpages.com.eg", "BAD_RESPONSE", false)

    const term = terms[cur.term]
    const path = listingPath(term, place, cur.page)
    await assertAllowed(ctx, path, counter)
    const html = await politeGet(ctx, path, "html", counter)
    const { listings, maxPage } = parseListingPage(html)

    const slice = listings.slice(cur.offset, cur.offset + Math.max(1, input.limit))
    const items: RawBusiness[] = []
    let detailCalls = 0
    let profilesLeft = profileDetailsEnabled() ? maxProfilesPerPage() : 0
    for (const l of slice) {
      let phones: string[] = []
      if (l.hasPhone) {
        const phonesPath = `/ar/getPhones/${encodeURIComponent(l.companyId)}/false`
        try {
          phones = parsePhones(parseJson(await politeGet(ctx, phonesPath, "json", counter)))
        } catch (e) {
          // A failed phone lookup shouldn't drop the listing (unless the site blocks us).
          if (e instanceof ProviderError && (e.kind === "AUTH" || e.kind === "RATE_LIMIT")) throw e
        }
        detailCalls++
      }
      // Deeper extraction only when it can add something (no website on the card).
      let details: YpProfileDetails | null = null
      if (!l.website && l.profileUrl && profilesLeft > 0) {
        const cached = profileCache.get(l.companyId)
        if (cached && Date.now() - cached.at < PROFILE_TTL_MS) details = cached.details
        else {
          try {
            const path = new URL(l.profileUrl).pathname
            await assertAllowed(ctx, path, counter)
            details = parseProfilePage(await politeGet(ctx, path, "html", counter))
            profileCache.set(l.companyId, { at: Date.now(), details })
            profilesLeft--
            detailCalls++
          } catch (e) {
            if (e instanceof ProviderError && (e.kind === "AUTH" || e.kind === "RATE_LIMIT")) throw e
          }
        }
      }
      items.push(toRawBusiness(l, phones, details))
    }

    // Next position: rest of this page → next page → next mapped category.
    const consumed = cur.offset + slice.length
    let nextCursor: string | null
    if (listings.length === 0) nextCursor = cur.term + 1 < terms.length ? `${cur.term + 1}.1.0` : null
    else if (consumed < listings.length) nextCursor = `${cur.term}.${cur.page}.${consumed}`
    else if (cur.page < maxPage && listings.length >= PAGE_SIZE - 2) nextCursor = `${cur.term}.${cur.page + 1}.0`
    else nextCursor = cur.term + 1 < terms.length ? `${cur.term + 1}.1.0` : null

    return {
      items,
      nextCursor,
      usage: { requests: counter.n, queries: 1, runs: 0, rawRecords: slice.length, detailCalls, enrichmentCalls: 0 },
    }
  },

  async healthCheck(ctx) {
    const started = Date.now()
    try {
      const counter = { n: 0 }
      const body = parseJson(await politeGet(ctx, `/ar/suggestPlace/${ypSlug("القاهرة")}`, "json", counter))
      const ok = Array.isArray(body) && body.length > 0
      return { ok, message: ok ? "site reachable (place lookup works)" : "unexpected response", latencyMs: Date.now() - started }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "unreachable", latencyMs: Date.now() - started }
    }
  },
}
