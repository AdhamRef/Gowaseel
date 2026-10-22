import { getCategory } from "../../taxonomy/categories"
import { geocodeArea, type GeoPoint } from "../geocode"
import { num, providerFetch, str, strList } from "../http"
import { ProviderError, type DiscoveryProvider, type ProviderPage, type RawBusiness } from "../types"

/**
 * SerpApi — Google Maps engine (engine=google_maps, type=search).
 * FREE TIER: 250 searches/month (each uncached request = 1 search; identical
 * requests within 1 hour are served from SerpApi's cache for free).
 * 20 results per page, `start` steps by 20 (recommended max 100).
 *
 * Rights: results are scraped Google Maps content. SerpApi's service is not
 * a license to store or resell Google data — DISPLAY only until reviewed.
 */

const ENV_KEY = "SERPAPI_API_KEY"
const PAGE = 20
const MAX_START = 100

export function zoomFor(point: Pick<GeoPoint, "level">): number {
  return point.level === "district" ? 15 : point.level === "city" ? 13 : 11
}

export function mapSerpLocal(it: Record<string, unknown>): RawBusiness | null {
  const name = str(it.title)
  if (!name) return null
  const gps = (it.gps_coordinates ?? {}) as Record<string, unknown>
  const status = `${str(it.open_state) ?? ""} ${str(it.business_status) ?? ""}`
  return {
    externalId: str(it.place_id) ?? (str(it.data_id) ? `serp:${str(it.data_id)}` : null),
    name,
    categories: [str(it.type), ...strList(it.types)].filter((x): x is string => !!x),
    address: str(it.address),
    lat: num(gps.latitude),
    lng: num(gps.longitude),
    phones: [str(it.phone)].filter((x): x is string => !!x),
    website: str(it.website),
    emails: [],
    socialLinks: [],
    permanentlyClosed: /permanently closed|مغلق نهائي/i.test(status),
  }
}

export function buildSerpUrl(args: { q: string; point: Pick<GeoPoint, "lat" | "lng" | "level">; start: number; apiKey: string }) {
  const qs = new URLSearchParams({
    engine: "google_maps",
    type: "search",
    q: args.q,
    ll: `@${args.point.lat.toFixed(6)},${args.point.lng.toFixed(6)},${zoomFor(args.point)}z`,
    hl: "ar",
    start: String(args.start),
    api_key: args.apiKey,
  })
  return `https://serpapi.com/search.json?${qs}`
}

export const serpapiMapsProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "serpapi_maps",
    pricing: {
      model: "FREE_TIER",
      freeQuota: { unit: "requests", perMonth: 240 },
      summary: "Free plan: 250 searches per month (20 places each, cached repeats are free). Paid from about $25/month for 1,000 searches.",
      pricingUrl: "https://serpapi.com/pricing",
    },
    displayName: "SerpApi — Google Maps results",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website", "coordinates", "place_id"],
    maxPageSize: PAGE,
    supportsPaging: true,
    requiresCredentials: true,
    credentialEnvVars: [ENV_KEY],
    docsUrl: "https://serpapi.com/google-maps-api",
    rightsSummary:
      "Scraped Google Maps results delivered by SerpApi. Using SerpApi does not grant rights to store, export or resell Google content. Display-only until the rights review is done.",
    defaultRights: {
      contentUses: ["DISPLAY"],
      identifierUses: ["DISPLAY", "CACHE"],
      contentRetentionDays: 30,
      displayRestricted: false,
      attribution: "Google Maps (via SerpApi)",
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const key = ctx.getSecret(ENV_KEY)
    if (!key) throw new ProviderError(`${ENV_KEY} not configured`, "CONFIG", false)
    const start = input.cursor ? Number(input.cursor) || 0 : 0
    if (start > MAX_START) return { items: [], nextCursor: null, usage: { requests: 0, queries: 0, runs: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0 } }
    const point = await geocodeArea(input.query, { fetchImpl: ctx.fetchImpl, signal: ctx.signal })
    if (!point) throw new ProviderError("unknown area", "CONFIG", false)
    const cat = getCategory(input.query.categoryKey)
    const q = [input.query.keywords, cat?.providerTerms.ar].filter(Boolean).join(" ") || "شركات"
    const res = (await providerFetch(ctx.fetchImpl, buildSerpUrl({ q, point, start, apiKey: key }), {
      method: "GET",
      headers: { Accept: "application/json" },
      timeoutMs: ctx.config.timeoutMs,
      parentSignal: ctx.signal,
    })) as { local_results?: unknown[]; error?: string; search_metadata?: { status?: string } }
    if (res?.error) {
      // SerpApi returns 200 with { error } for "no results" and for account issues.
      if (/hasn.t returned any results|no results/i.test(res.error)) {
        return { items: [], nextCursor: null, usage: { requests: 1, queries: 1, runs: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0 } }
      }
      const auth = /api key|run out of searches|plan|account/i.test(res.error)
      throw new ProviderError(`serpapi: ${res.error.slice(0, 120)}`, auth ? "AUTH" : "UPSTREAM", !auth)
    }
    const list = Array.isArray(res?.local_results) ? res.local_results : []
    const items = list
      .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map(mapSerpLocal)
      .filter((x): x is RawBusiness => !!x)
    return {
      items,
      nextCursor: list.length >= PAGE && start + PAGE <= MAX_START ? String(start + PAGE) : null,
      usage: { requests: 1, queries: 1, runs: 0, rawRecords: list.length, detailCalls: 0, enrichmentCalls: 0 },
    }
  },

  async healthCheck(ctx) {
    const key = ctx.getSecret(ENV_KEY)
    if (!key) return { ok: false, message: `${ENV_KEY} missing`, latencyMs: 0 }
    const started = Date.now()
    try {
      // Account endpoint is free and shows remaining searches.
      const res = (await providerFetch(ctx.fetchImpl, `https://serpapi.com/account.json?api_key=${encodeURIComponent(key)}`, {
        method: "GET",
        timeoutMs: 10_000,
        parentSignal: ctx.signal,
      })) as { total_searches_left?: number; plan_searches_left?: number }
      const left = res?.total_searches_left ?? res?.plan_searches_left
      return { ok: true, message: typeof left === "number" ? `${left} searches left this month` : "key valid", latencyMs: Date.now() - started }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "health check failed", latencyMs: Date.now() - started }
    }
  },
}
