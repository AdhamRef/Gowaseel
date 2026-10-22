import { geocodeArea, userAgent } from "../geocode"
import { OSM_ANY_BUSINESS, OSM_TAGS } from "../categoryMaps"
import { num, providerFetch, str } from "../http"
import { ProviderError, type DiscoveryProvider, type ProviderPage, type RawBusiness } from "../types"

/**
 * OpenStreetMap via the Overpass API — FREE, no API key.
 *
 * Data: © OpenStreetMap contributors, Open Database License (ODbL 1.0):
 * use, export and redistribution are allowed WITH attribution; a public
 * "derivative database" must stay under ODbL (share-alike). Coverage of
 * Egyptian businesses varies a lot by area and contact fields are often
 * missing — great as a free first source, not a complete one.
 *
 * Load: the public overpass-api.de servers are a shared community resource
 * and not meant as a commercial backend; the default quota is therefore
 * small (≈100 queries/day). For real volume, self-host Overpass (or use a
 * paid Overpass host) and point OVERPASS_URL at it, then raise
 * PROVIDER_QUOTA_OSM_OVERPASS_PER_DAY.
 */

const PHONE_KEYS = ["phone", "contact:phone", "mobile", "contact:mobile"]
const WEBSITE_KEYS = ["website", "contact:website", "url"]
const EMAIL_KEYS = ["email", "contact:email"]
const SOCIAL_KEYS = ["contact:facebook", "facebook", "contact:instagram", "instagram", "contact:linkedin", "contact:twitter", "contact:tiktok"]
const KIND_KEYS = ["amenity", "shop", "office", "craft", "healthcare", "tourism", "leisure", "industrial", "man_made"]

const PUBLIC_ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]

/** OVERPASS_URL may list several endpoints (comma-separated); they are tried in order. */
export function overpassEndpoints(): string[] {
  const list = (process.env.OVERPASS_URL || "").split(",").map((u) => u.trim()).filter(Boolean)
  return list.length ? list : PUBLIC_ENDPOINTS
}

/** Escape user keywords for an Overpass regex inside a double-quoted string. */
export function overpassRegex(text: string): string {
  return text
    .trim()
    .slice(0, 60)
    .replace(/[\\.*+?^${}()|[\]]/g, "\\$&")
    .replace(/"/g, '\\"')
}

/** Build the Overpass QL query for a category/keyword around a point. */
export function buildOverpassQuery(args: { categoryKey: string | null; keywords: string | null; lat: number; lng: number; radiusM: number; limit: number; timeoutS?: number }): string {
  const base = args.categoryKey && OSM_TAGS[args.categoryKey] ? OSM_TAGS[args.categoryKey] : OSM_ANY_BUSINESS
  const name = args.keywords ? `["name"~"${overpassRegex(args.keywords)}",i]` : '["name"]'
  const around = `(around:${Math.round(args.radiusM)},${args.lat.toFixed(5)},${args.lng.toFixed(5)})`
  const parts = base.map((sel) => `  nwr${sel}${name}${around};`).join("\n")
  return `[out:json][timeout:${args.timeoutS ?? 25}];\n(\n${parts}\n);\nout center tags ${Math.max(1, Math.floor(args.limit))};`
}

function firstTag(tags: Record<string, string>, keys: string[]): string | null {
  for (const k of keys) if (tags[k]?.trim()) return tags[k].trim()
  return null
}

function splitMulti(v: string | null): string[] {
  return v ? v.split(/\s*;\s*/).filter(Boolean) : []
}

export function mapOsmElement(el: Record<string, unknown>): RawBusiness | null {
  const tags = (el.tags ?? {}) as Record<string, string>
  const name = str(tags["name:ar"]) ?? str(tags.name) ?? str(tags["name:en"])
  if (!name) return null
  const center = (el.center ?? {}) as Record<string, unknown>
  const addr = [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"] ?? tags["addr:district"], tags["addr:city"]].filter((x) => x && x.trim()).join("، ")
  const type = str(el.type)
  const id = str(el.id)
  return {
    externalId: type && id ? `osm:${type}/${id}` : null,
    name,
    categories: KIND_KEYS.map((k) => (tags[k] ? `${k}:${tags[k]}` : null)).filter((x): x is string => !!x),
    address: addr || str(tags["addr:full"]),
    lat: num(el.lat) ?? num(center.lat),
    lng: num(el.lon) ?? num(center.lon),
    phones: [...new Set(PHONE_KEYS.flatMap((k) => splitMulti(tags[k] ?? null)))],
    website: firstTag(tags, WEBSITE_KEYS),
    emails: [...new Set(EMAIL_KEYS.flatMap((k) => splitMulti(tags[k] ?? null)))],
    socialLinks: SOCIAL_KEYS.map((k) => tags[k]?.trim()).filter((x): x is string => !!x),
    permanentlyClosed: tags["disused:amenity"] !== undefined || tags["disused:shop"] !== undefined,
  }
}

export const osmOverpassProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "osm_overpass",
    pricing: {
      model: "FREE",
      // Public servers: "<10,000 queries/day" for everyone; for regular automated use "divide by 100".
      freeQuota: { unit: "requests", perDay: 100 },
      summary: "Free open data, no API key. The public Overpass servers are shared — keep volume low or self-host (OVERPASS_URL).",
      pricingUrl: "https://wiki.openstreetmap.org/wiki/Overpass_API",
    },
    displayName: "OpenStreetMap (Overpass API)",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website", "email", "social", "coordinates"],
    maxPageSize: 200,
    supportsPaging: false,
    requiresCredentials: false,
    credentialEnvVars: [],
    docsUrl: "https://wiki.openstreetmap.org/wiki/Overpass_API",
    rightsSummary:
      "OpenStreetMap data under ODbL 1.0: display, export and reuse are permitted with attribution (\"© OpenStreetMap contributors\"). A publicly used derivative database must also be ODbL (share-alike) — review before enabling REUSE.",
    defaultRights: {
      contentUses: ["DISPLAY", "EXPORT", "CACHE"],
      identifierUses: ["DISPLAY", "CACHE", "REUSE"],
      contentRetentionDays: null,
      displayRestricted: false,
      attribution: "© OpenStreetMap contributors (ODbL)",
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const empty = { items: [], nextCursor: null, usage: { requests: 0, queries: 0, runs: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0 } }
    // One query per job: Overpass has no pagination.
    if (input.cursor) return empty
    const point = await geocodeArea(input.query, { fetchImpl: ctx.fetchImpl, signal: ctx.signal })
    if (!point) throw new ProviderError("unknown area", "CONFIG", false)
    const endpoints = overpassEndpoints()
    // Share the time budget between endpoints so one dead mirror can't eat it all.
    const perEndpointMs = Math.max(10_000, Math.floor(ctx.config.timeoutMs / endpoints.length))
    const timeoutS = Math.max(8, Math.min(60, Math.floor(perEndpointMs / 1000) - 2))
    const query = buildOverpassQuery({ categoryKey: input.query.categoryKey, keywords: input.query.keywords, lat: point.lat, lng: point.lng, radiusM: point.radiusM, limit: input.limit, timeoutS })
    let res: { elements?: unknown[]; remark?: string } | null = null
    let lastError: unknown = null
    let requests = 0
    for (const url of endpoints) {
      requests++
      try {
        res = (await providerFetch(ctx.fetchImpl, url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": userAgent(), Accept: "application/json" },
          body: new URLSearchParams({ data: query }).toString(),
          timeoutMs: perEndpointMs,
          parentSignal: ctx.signal,
        })) as { elements?: unknown[]; remark?: string }
        if (res && Array.isArray(res.elements)) break
      } catch (e) {
        lastError = e
        if (ctx.signal.aborted || (e instanceof ProviderError && !e.retryable)) throw e
      }
    }
    if (!res) throw lastError instanceof ProviderError ? lastError : new ProviderError("all Overpass endpoints failed", "UPSTREAM", true)
    if (!Array.isArray(res.elements)) throw new ProviderError(res?.remark ? `overpass: ${res.remark.slice(0, 120)}` : "expected elements array", "BAD_RESPONSE", false)
    const items = res.elements
      .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map(mapOsmElement)
      .filter((x): x is RawBusiness => !!x)
    return { items, nextCursor: null, usage: { requests, queries: 1, runs: 0, rawRecords: res.elements.length, detailCalls: 0, enrichmentCalls: 0 } }
  },

  async healthCheck(ctx) {
    const started = Date.now()
    try {
      // /status is free and doesn't run a query.
      const url = overpassEndpoints()[0].replace(/\/interpreter\/?$/, "/status")
      const res = await ctx.fetchImpl(url, { headers: { "User-Agent": userAgent() }, signal: ctx.signal })
      const text = (await res.text()).slice(0, 400)
      const slots = /(\d+) slots available now/.exec(text)?.[1]
      return { ok: res.ok, message: res.ok ? (slots ? `${slots} query slots available` : "reachable") : `status ${res.status}`, latencyMs: Date.now() - started }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "unreachable", latencyMs: Date.now() - started }
    }
  },
}
