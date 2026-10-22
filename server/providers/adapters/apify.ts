import { getCategory } from "../../taxonomy/categories"
import { getCity, getDistrict, getGovernorate } from "../../taxonomy/geo"
import { num, providerFetch, str, strList } from "../http"
import { ProviderError, type DiscoveryProvider, type ProviderPage, type RawBusiness } from "../types"

/**
 * Apify Actor adapter (default actor: compass/crawler-google-places).
 *
 * STATUS: REQUIRES_CREDENTIALS + rights review. Disabled by default.
 * Uses POST /v2/acts/{actorId}/run-sync-get-dataset-items with a Bearer
 * token. Input/output field names follow the actor's published schema
 * (searchStringsArray, locationQuery, maxCrawledPlacesPerSearch, language,
 * countryCode / title, phone, website, address, categoryName, placeId,
 * location). The actor is pay-per-event; configure the verified price in
 * /admin/provider-costs. Contact/social enrichment add-ons are NOT requested
 * (they are separately billed and may collect personal data).
 */

const ENV_TOKEN = "APIFY_TOKEN"

export function mapApifyItem(it: Record<string, unknown>): RawBusiness | null {
  const name = str(it.title)
  if (!name) return null
  const loc = (it.location ?? {}) as Record<string, unknown>
  return {
    externalId: str(it.placeId),
    name,
    categories: [str(it.categoryName), ...strList(it.categories)].filter((x): x is string => !!x),
    address: str(it.address),
    lat: num(loc.lat),
    lng: num(loc.lng),
    phones: [str(it.phoneUnformatted) ?? str(it.phone)].filter((x): x is string => !!x),
    website: str(it.website),
    emails: [],
    socialLinks: [],
    permanentlyClosed: it.permanentlyClosed === true,
  }
}

export const apifyProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "apify",
    pricing: {
      model: "FREE_TIER",
      // Free plan: $5 platform credit/month; this actor costs ~$5 per 1,000 places on Free (≈1,000 places).
      freeQuota: { unit: "records", perMonth: 900 },
      summary: "Free plan: $5 credit per month (≈1,000 places with this actor). Runs are blocked by Apify once the credit is used.",
      pricingUrl: "https://apify.com/compass/crawler-google-places/pricing",
    },
    displayName: "Apify Actor — Google Maps crawler",
    isDemo: false,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone", "website", "coordinates", "place_id"],
    maxPageSize: 200,
    supportsPaging: false,
    requiresCredentials: true,
    credentialEnvVars: [ENV_TOKEN],
    docsUrl: "https://apify.com/compass/crawler-google-places",
    rightsSummary:
      "Third-party actor scraping Google Maps. Apify platform availability does not grant redistribution rights. Verify the actor's terms, billing events and Google terms before enabling export/reuse.",
    defaultRights: {
      contentUses: ["DISPLAY"],
      identifierUses: ["DISPLAY", "CACHE"],
      contentRetentionDays: 30,
      displayRestricted: false,
    },
  },

  async search(input, ctx): Promise<ProviderPage> {
    const token = ctx.getSecret(ENV_TOKEN)
    if (!token) throw new ProviderError(`${ENV_TOKEN} not configured`, "CONFIG", false)
    if (input.cursor) {
      // Single synchronous run per job; no further pages.
      return { items: [], nextCursor: null, usage: { requests: 0, queries: 0, runs: 0, rawRecords: 0, detailCalls: 0, enrichmentCalls: 0 } }
    }
    const actorId = (process.env.APIFY_ACTOR_ID || "compass~crawler-google-places").replace("/", "~")
    const cat = getCategory(input.query.categoryKey)
    const q = input.query
    const location = [
      getDistrict(q.governorateKey, q.cityKey, q.districtKey)?.en,
      getCity(q.governorateKey, q.cityKey)?.en,
      getGovernorate(q.governorateKey)?.en,
      "Egypt",
    ].filter(Boolean).join(", ")
    const body = {
      searchStringsArray: [q.keywords || cat?.providerTerms.en || "business"],
      locationQuery: location,
      maxCrawledPlacesPerSearch: Math.min(input.limit, 200),
      language: "ar",
      countryCode: "eg",
      skipClosedPlaces: true,
      scrapeContacts: false,
      scrapeSocialMediaProfiles: false,
      maxReviews: 0,
      maxImages: 0,
    }
    const url = `https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?timeout=${Math.floor(ctx.config.timeoutMs / 1000)}`
    const res = await providerFetch(ctx.fetchImpl, url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      timeoutMs: ctx.config.timeoutMs + 5000,
      parentSignal: ctx.signal,
    })
    if (!Array.isArray(res)) throw new ProviderError("expected dataset items array", "BAD_RESPONSE", false)
    const items = res
      .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map(mapApifyItem)
      .filter((x): x is RawBusiness => !!x)
    return {
      items,
      nextCursor: null,
      usage: { requests: 1, queries: 1, runs: 1, rawRecords: res.length, detailCalls: 0, enrichmentCalls: 0 },
    }
  },

  async healthCheck(ctx) {
    const token = ctx.getSecret(ENV_TOKEN)
    if (!token) return { ok: false, message: `${ENV_TOKEN} missing`, latencyMs: 0 }
    const started = Date.now()
    try {
      // Free metadata call: verifies the token without running the actor.
      await providerFetch(ctx.fetchImpl, "https://api.apify.com/v2/users/me", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        timeoutMs: 10_000,
        parentSignal: ctx.signal,
      })
      return { ok: true, message: "token valid", latencyMs: Date.now() - started }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "health check failed", latencyMs: Date.now() - started }
    }
  },
}
