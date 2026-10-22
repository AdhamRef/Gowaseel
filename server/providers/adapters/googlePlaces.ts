import { getCategory } from "../../taxonomy/categories"
import { geoQueryText } from "../../taxonomy/geo"
import { num, providerFetch, str } from "../http"
import { ProviderError, type DiscoveryProvider, type ProviderPage, type RawBusiness } from "../types"

/**
 * Official Google Places API (New) — Text Search. OPTIONAL, RESTRICTED.
 *
 * Google Maps Platform terms restrict caching/storing/exporting Places
 * content. Only the Place ID may be stored indefinitely. This adapter
 * therefore marks content DISPLAY-only with a short retention, sets
 * displayRestricted (attribution required), and Gowasel never exports or
 * resells its content fields. It is NOT a source for resale lists.
 */

const ENV_KEY = "GOOGLE_PLACES_API_KEY"
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.location",
  "places.types",
  "places.primaryType",
  "places.businessStatus",
  "nextPageToken",
].join(",")

export function mapPlace(p: Record<string, unknown>): RawBusiness | null {
  const dn = p.displayName as { text?: string } | undefined
  const name = str(dn?.text)
  if (!name) return null
  const loc = (p.location ?? {}) as Record<string, unknown>
  return {
    externalId: str(p.id),
    name,
    categories: [str(p.primaryType), ...(Array.isArray(p.types) ? (p.types as unknown[]).map(str) : [])].filter((x): x is string => !!x),
    address: str(p.formattedAddress),
    lat: num(loc.latitude),
    lng: num(loc.longitude),
    phones: [str(p.internationalPhoneNumber) ?? str(p.nationalPhoneNumber)].filter((x): x is string => !!x),
    website: str(p.websiteUri),
    emails: [],
    socialLinks: [],
    permanentlyClosed: p.businessStatus === "CLOSED_PERMANENTLY",
  }
}

export const googlePlacesProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "google_places",
    pricing: {
      model: "FREE_TIER",
      // Phone/website in the field mask → "Text Search Enterprise" SKU: 1,000 free requests/month.
      freeQuota: { unit: "requests", perMonth: 950 },
      summary: "Text Search Enterprise (phone/website fields): 1,000 free requests per month, then about $35 per 1,000.",
      pricingUrl: "https://developers.google.com/maps/billing-and-pricing/pricing",
    },
    displayName: "Google Places API (official, restricted)",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website", "coordinates", "place_id"],
    maxPageSize: 20,
    supportsPaging: true,
    requiresCredentials: true,
    credentialEnvVars: [ENV_KEY],
    docsUrl: "https://developers.google.com/maps/documentation/places/web-service/text-search",
    rightsSummary:
      "Official API under Google Maps Platform terms: content may not be cached beyond permitted limits, exported, or resold; Place IDs may be stored. Attribution required. Display-only in Gowasel.",
    defaultRights: {
      contentUses: ["DISPLAY"],
      identifierUses: ["DISPLAY", "CACHE", "REUSE"],
      contentRetentionDays: 30,
      displayRestricted: true,
      attribution: "Google Maps",
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const key = ctx.getSecret(ENV_KEY)
    if (!key) throw new ProviderError(`${ENV_KEY} not configured`, "CONFIG", false)
    const cat = getCategory(input.query.categoryKey)
    const term = input.query.keywords || cat?.providerTerms.ar || "شركة"
    const body: Record<string, unknown> = {
      textQuery: `${term} ${geoQueryText(input.query, "ar")}`,
      languageCode: "ar",
      regionCode: "EG",
      pageSize: Math.min(20, input.limit),
    }
    if (input.cursor) body.pageToken = input.cursor
    const res = (await providerFetch(ctx.fetchImpl, "https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELD_MASK },
      body: JSON.stringify(body),
      timeoutMs: ctx.config.timeoutMs,
      parentSignal: ctx.signal,
    })) as { places?: Record<string, unknown>[]; nextPageToken?: string }
    const places = Array.isArray(res?.places) ? res.places : []
    return {
      items: places.map(mapPlace).filter((x): x is RawBusiness => !!x),
      nextCursor: res?.nextPageToken ?? null,
      usage: { requests: 1, queries: 1, runs: 0, rawRecords: places.length, detailCalls: 0, enrichmentCalls: 0 },
    }
  },

  async healthCheck(ctx) {
    const key = ctx.getSecret(ENV_KEY)
    return key
      ? { ok: true, message: "credentials present (no billable call made)", latencyMs: 0 }
      : { ok: false, message: `${ENV_KEY} missing`, latencyMs: 0 }
  },
}
