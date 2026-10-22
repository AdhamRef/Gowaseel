import { geocodeArea } from "../geocode"
import { GEOAPIFY_ANY_BUSINESS, GEOAPIFY_CATEGORIES } from "../categoryMaps"
import { num, providerFetch, str, strList } from "../http"
import { ProviderError, type DiscoveryProvider, type ProviderPage, type RawBusiness } from "../types"

/**
 * Geoapify Places API v2 — FREE TIER (3,000 credits/day, no card).
 * A Places request costs 1 credit per 20 places returned, so with pages of
 * ≤100 places one request is ≤5 credits; the default quota (550 requests/day)
 * keeps us safely under 3,000 credits. The area is a circle around our
 * geocoded point (no extra geocoding credits).
 *
 * Data is OpenStreetMap-based (ODbL) served under Geoapify's terms:
 * attribution "Powered by Geoapify" + "© OpenStreetMap contributors".
 * Review Geoapify's terms on storage/redistribution before widening rights.
 */

const ENV_KEY = "GEOAPIFY_API_KEY"
const PAGE = 100

export function mapGeoapifyFeature(f: Record<string, unknown>): RawBusiness | null {
  const p = (f.properties ?? {}) as Record<string, unknown>
  const ds = (p.datasource ?? {}) as Record<string, unknown>
  const raw = (ds.raw ?? {}) as Record<string, unknown>
  const contact = (p.contact ?? {}) as Record<string, unknown>
  const name = str(raw["name:ar"]) ?? str(p.name) ?? str(raw.name)
  if (!name) return null
  const phones = [str(contact.phone), str(raw.phone), str(raw["contact:phone"]), str(raw["contact:mobile"])]
    .filter((x): x is string => !!x)
    .flatMap((x) => x.split(/\s*;\s*/))
  const emails = [str(contact.email), str(raw.email), str(raw["contact:email"])].filter((x): x is string => !!x)
  const socials = [str(raw["contact:facebook"]), str(raw["contact:instagram"]), str(raw["contact:linkedin"])].filter((x): x is string => !!x)
  return {
    externalId: str(p.place_id) ? `geoapify:${str(p.place_id)}` : null,
    name,
    categories: strList(p.categories),
    address: str(p.formatted) ?? ([str(p.address_line1), str(p.address_line2)].filter(Boolean).join("، ") || null),
    lat: num(p.lat),
    lng: num(p.lon),
    phones: [...new Set(phones)],
    website: str(p.website) ?? str(raw.website) ?? str(raw["contact:website"]),
    emails: [...new Set(emails)],
    socialLinks: socials,
    permanentlyClosed: false,
  }
}

/** Build the Places request URL (exported for tests; never log it — it carries the key). */
export function buildGeoapifyUrl(args: { categoryKey: string | null; keywords: string | null; lat: number; lng: number; radiusM: number; limit: number; offset: number; apiKey: string }) {
  const cats = (args.categoryKey && GEOAPIFY_CATEGORIES[args.categoryKey]) || GEOAPIFY_ANY_BUSINESS
  const qs = new URLSearchParams({
    categories: cats.join(","),
    filter: `circle:${args.lng.toFixed(5)},${args.lat.toFixed(5)},${Math.round(args.radiusM)}`,
    bias: `proximity:${args.lng.toFixed(5)},${args.lat.toFixed(5)}`,
    limit: String(Math.max(1, Math.min(PAGE, args.limit))),
    offset: String(Math.max(0, args.offset)),
    lang: "ar",
    apiKey: args.apiKey,
  })
  if (args.keywords) qs.set("name", args.keywords.slice(0, 60))
  return `https://api.geoapify.com/v2/places?${qs}`
}

export const geoapifyProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "geoapify",
    pricing: {
      model: "FREE_TIER",
      freeQuota: { unit: "requests", perDay: 550 },
      summary: "Free plan: 3,000 credits per day (1 credit per 20 places), no credit card. Paid plans from about $59/month.",
      pricingUrl: "https://www.geoapify.com/pricing/",
    },
    displayName: "Geoapify Places (OpenStreetMap)",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website", "email", "coordinates", "place_id"],
    maxPageSize: PAGE,
    supportsPaging: true,
    requiresCredentials: true,
    credentialEnvVars: [ENV_KEY],
    docsUrl: "https://apidocs.geoapify.com/docs/places/",
    rightsSummary:
      "OpenStreetMap-derived data (ODbL) delivered under Geoapify's terms. Attribution required (Geoapify + OpenStreetMap). Confirm Geoapify's storage/redistribution terms before enabling EXPORT/REUSE.",
    defaultRights: {
      contentUses: ["DISPLAY", "CACHE"],
      identifierUses: ["DISPLAY", "CACHE"],
      contentRetentionDays: 30,
      displayRestricted: false,
      attribution: "Powered by Geoapify · © OpenStreetMap contributors",
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const key = ctx.getSecret(ENV_KEY)
    if (!key) throw new ProviderError(`${ENV_KEY} not configured`, "CONFIG", false)
    const point = await geocodeArea(input.query, { fetchImpl: ctx.fetchImpl, signal: ctx.signal })
    if (!point) throw new ProviderError("unknown area", "CONFIG", false)
    const offset = input.cursor ? Number(input.cursor) || 0 : 0
    const limit = Math.min(PAGE, input.limit)
    const res = (await providerFetch(ctx.fetchImpl, buildGeoapifyUrl({ categoryKey: input.query.categoryKey, keywords: input.query.keywords, lat: point.lat, lng: point.lng, radiusM: point.radiusM, limit, offset, apiKey: key }), {
      method: "GET",
      headers: { Accept: "application/json" },
      timeoutMs: ctx.config.timeoutMs,
      parentSignal: ctx.signal,
    })) as { features?: unknown[] }
    if (!res || !Array.isArray(res.features)) throw new ProviderError("expected GeoJSON features", "BAD_RESPONSE", false)
    const items = res.features
      .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map(mapGeoapifyFeature)
      .filter((x): x is RawBusiness => !!x)
    return {
      items,
      // A full page means there may be more.
      nextCursor: res.features.length >= limit ? String(offset + res.features.length) : null,
      usage: { requests: 1, queries: 1, runs: 0, rawRecords: res.features.length, detailCalls: 0, enrichmentCalls: 0 },
    }
  },

  async healthCheck(ctx) {
    const key = ctx.getSecret(ENV_KEY)
    // Any real call spends a credit; presence check only.
    return key ? { ok: true, message: "API key present (no call made)", latencyMs: 0 } : { ok: false, message: `${ENV_KEY} missing`, latencyMs: 0 }
  },
}
