import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { SourceProvider } from "@prisma/client"
import { buildOverpassQuery, mapOsmElement, osmOverpassProvider, overpassRegex } from "@/server/providers/adapters/osmOverpass"
import { buildGeoapifyUrl, geoapifyProvider, mapGeoapifyFeature } from "@/server/providers/adapters/geoapify"
import { buildSerpUrl, mapSerpLocal, serpapiMapsProvider, zoomFor } from "@/server/providers/adapters/serpapiMaps"
import { clearGeocodeCache, geocodeArea, GOVERNORATE_CENTERS } from "@/server/providers/geocode"
import { effectiveQuota, isFreeMode, quotaDecision, recordsRemaining } from "@/server/providers/freeTier"
import { checkEligibility } from "@/server/providers/routing"
import { listAdapters } from "@/server/providers/registry"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { CORE_CATEGORY_KEYS } from "../data/core-categories"
import { GEOAPIFY_CATEGORIES, OSM_TAGS } from "@/server/providers/categoryMaps"
import type { ProviderContext, ProviderRuntimeConfig } from "@/server/providers/types"

const query = { intent: "BUSINESS" as const, categoryKey: "restaurants", keywords: null, keywordsNormalized: null, governorateKey: "cairo", cityKey: null, districtKey: null, requirePhone: false, requireWebsite: false }

function ctx(fetchImpl: typeof fetch, secrets: Record<string, string> = {}): ProviderContext {
  const config = { timeoutMs: 20000 } as ProviderRuntimeConfig
  return { config, signal: new AbortController().signal, fetchImpl, getSecret: (k) => secrets[k] }
}

function jsonFetch(body: unknown, seen: string[] = []): typeof fetch {
  return (async (url: string | URL | Request) => {
    seen.push(String(url))
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })
  }) as typeof fetch
}

describe("taxonomy coverage for free sources", () => {
  it("every governorate has a built-in centre", () => {
    for (const g of GOVERNORATES) expect(GOVERNORATE_CENTERS[g.key], g.key).toBeDefined()
  })
  it("the original categories map to OSM tags and Geoapify categories; newer types fall back to any business + the name", () => {
    for (const k of CORE_CATEGORY_KEYS) {
      expect(OSM_TAGS[k]?.length, k).toBeGreaterThan(0)
      expect(GEOAPIFY_CATEGORIES[k]?.length, k).toBeGreaterThan(0)
    }
    for (const c of CATEGORIES) {
      const q = buildOverpassQuery({ categoryKey: c.key, keywords: null, lat: 30, lng: 31, radiusM: 1000, limit: 10 })
      expect(q, c.key).toMatch(/nwr\[/)
    }
  })
  it("every installed adapter declares pricing", () => {
    for (const a of listAdapters()) expect(["FREE", "FREE_TIER", "PAID"]).toContain(a.capabilities.pricing.model)
  })
})

describe("geocoder", () => {
  beforeEach(() => clearGeocodeCache())
  it("uses the built-in centre for a governorate without calling the network", async () => {
    const seen: string[] = []
    const p = await geocodeArea({ governorateKey: "giza", cityKey: null, districtKey: null }, { fetchImpl: jsonFetch([], seen) })
    expect(p).toMatchObject({ level: "governorate", source: "builtin" })
    expect(seen).toHaveLength(0)
  })
  it("resolves a district through Nominatim and caches it", async () => {
    const seen: string[] = []
    const f = jsonFetch([{ lat: "30.05", lon: "31.33" }], seen)
    const q = { governorateKey: "cairo", cityKey: "cairo-city", districtKey: "nasr-city" }
    const a = await geocodeArea(q, { fetchImpl: f })
    expect(a).toMatchObject({ lat: 30.05, lng: 31.33, level: "district", source: "nominatim" })
    expect(seen[0]).toContain("nominatim")
    expect(seen[0]).toContain("countrycodes=eg")
    await geocodeArea(q, { fetchImpl: f })
    expect(seen).toHaveLength(1)
  })
  it("falls back to the governorate centre when lookup fails", async () => {
    const failing = (async () => new Response("nope", { status: 500 })) as typeof fetch
    const p = await geocodeArea({ governorateKey: "cairo", cityKey: "new-cairo", districtKey: null }, { fetchImpl: failing })
    expect(p).toMatchObject({ source: "fallback", lat: GOVERNORATE_CENTERS.cairo.lat })
  })
})

describe("OpenStreetMap / Overpass adapter", () => {
  it("escapes keywords for the Overpass regex", () => {
    expect(overpassRegex('sushi "bar" (new)')).toBe('sushi \\"bar\\" \\(new\\)')
  })
  it("builds a bounded around-query from category tags", () => {
    const q = buildOverpassQuery({ categoryKey: "pharmacies", keywords: null, lat: 30, lng: 31, radiusM: 3500, limit: 40 })
    expect(q).toContain('nwr["amenity"="pharmacy"]["name"](around:3500,30.00000,31.00000);')
    expect(q).toMatch(/out center tags 40;$/)
  })
  it("maps OSM tags to a business, preferring the Arabic name", () => {
    const b = mapOsmElement({
      type: "node",
      id: 42,
      lat: 30.1,
      lon: 31.2,
      tags: { name: "Pharmacy X", "name:ar": "صيدلية إكس", amenity: "pharmacy", phone: "+20 2 1234 5678; +20 100 000 0000", "contact:website": "https://x.example", email: "info@x.example", "addr:street": "شارع النصر", "addr:city": "القاهرة", "contact:facebook": "https://facebook.com/x" },
    })
    expect(b).toMatchObject({ externalId: "osm:node/42", name: "صيدلية إكس", website: "https://x.example", lat: 30.1, emails: ["info@x.example"] })
    expect(b?.phones).toHaveLength(2)
    expect(b?.categories).toContain("amenity:pharmacy")
    expect(mapOsmElement({ tags: {} })).toBeNull()
  })
  it("searches once per job (no paging) with a mocked response", async () => {
    clearGeocodeCache()
    const seen: string[] = []
    const page = await osmOverpassProvider.search(
      { query, jobId: "j", userId: "u", limit: 20, cursor: null, isDemoJob: false },
      ctx(jsonFetch({ elements: [{ type: "way", id: 7, center: { lat: 30, lon: 31 }, tags: { name: "مطعم", amenity: "restaurant" } }] }, seen)),
    )
    expect(page.items).toHaveLength(1)
    expect(page.items[0].lat).toBe(30)
    expect(page.nextCursor).toBeNull()
    expect(page.usage.requests).toBe(1)
    const again = await osmOverpassProvider.search({ query, jobId: "j", userId: "u", limit: 20, cursor: "x", isDemoJob: false }, ctx(jsonFetch({ elements: [] }, seen)))
    expect(again.items).toHaveLength(0)
    expect(seen).toHaveLength(1)
  })
})

describe("Overpass endpoint fallback", () => {
  it("tries the next endpoint when one fails", async () => {
    const saved = process.env.OVERPASS_URL
    process.env.OVERPASS_URL = "https://a.example/api/interpreter, https://b.example/api/interpreter"
    try {
      const seen: string[] = []
      const f = (async (url: string | URL | Request) => {
        seen.push(String(url))
        if (String(url).includes("a.example")) return new Response("busy", { status: 504 })
        return new Response(JSON.stringify({ elements: [{ type: "node", id: 1, lat: 30, lon: 31, tags: { name: "X" } }] }), { status: 200 })
      }) as typeof fetch
      const page = await osmOverpassProvider.search({ query, jobId: "j", userId: "u", limit: 5, cursor: null, isDemoJob: false }, ctx(f))
      expect(seen).toEqual(["https://a.example/api/interpreter", "https://b.example/api/interpreter"])
      expect(page.items).toHaveLength(1)
      expect(page.usage.requests).toBe(2)
    } finally {
      if (saved === undefined) delete process.env.OVERPASS_URL
      else process.env.OVERPASS_URL = saved
    }
  })
})

describe("Geoapify adapter", () => {
  it("maps a GeoJSON feature using contact + raw OSM fields", () => {
    const b = mapGeoapifyFeature({ properties: { name: "Cafe Y", place_id: "abc", lat: 30, lon: 31, formatted: "Nasr City, Cairo", categories: ["catering.cafe"], contact: { phone: "+20 2 5555 5555" }, datasource: { raw: { website: "https://y.example", "contact:email": "hi@y.example" } } } })
    expect(b).toMatchObject({ externalId: "geoapify:abc", name: "Cafe Y", website: "https://y.example", emails: ["hi@y.example"], phones: ["+20 2 5555 5555"] })
    expect(mapGeoapifyFeature({ properties: {} })).toBeNull()
  })
  it("builds a circle-filtered, paged request", () => {
    const u = new URL(buildGeoapifyUrl({ categoryKey: "gyms", keywords: "gold", lat: 30, lng: 31, radiusM: 9000, limit: 500, offset: 100, apiKey: "k" }))
    expect(u.searchParams.get("categories")).toBe("sport.fitness")
    expect(u.searchParams.get("filter")).toBe("circle:31.00000,30.00000,9000")
    expect(u.searchParams.get("limit")).toBe("100")
    expect(u.searchParams.get("offset")).toBe("100")
    expect(u.searchParams.get("name")).toBe("gold")
  })
  it("requires its API key and pages by offset", async () => {
    await expect(geoapifyProvider.search({ query, jobId: "j", userId: "u", limit: 2, cursor: null, isDemoJob: false }, ctx(jsonFetch({ features: [] })))).rejects.toThrow(/GEOAPIFY_API_KEY/)
    const features = [{ properties: { name: "A", place_id: "1", lat: 1, lon: 1 } }, { properties: { name: "B", place_id: "2", lat: 1, lon: 1 } }]
    const page = await geoapifyProvider.search({ query, jobId: "j", userId: "u", limit: 2, cursor: null, isDemoJob: false }, ctx(jsonFetch({ features }), { GEOAPIFY_API_KEY: "k" }))
    expect(page.items).toHaveLength(2)
    expect(page.nextCursor).toBe("2")
  })
})

describe("SerpApi Google Maps adapter", () => {
  it("maps local results", () => {
    expect(mapSerpLocal({ title: "Z", place_id: "ChIJ1", phone: "02 1234 5678", website: "https://z.example", gps_coordinates: { latitude: 30, longitude: 31 }, type: "Restaurant", address: "Maadi" })).toMatchObject({
      externalId: "ChIJ1",
      phones: ["02 1234 5678"],
      lat: 30,
      website: "https://z.example",
    })
    expect(mapSerpLocal({})).toBeNull()
  })
  it("builds the request with ll origin and zoom by area level", () => {
    expect(zoomFor({ level: "district" })).toBe(15)
    const u = new URL(buildSerpUrl({ q: "مطعم", point: { lat: 30, lng: 31, level: "city" }, start: 20, apiKey: "k" }))
    expect(u.searchParams.get("engine")).toBe("google_maps")
    expect(u.searchParams.get("ll")).toBe("@30.000000,31.000000,13z")
    expect(u.searchParams.get("start")).toBe("20")
  })
  it("treats 'no results' as an empty page and account errors as AUTH", async () => {
    const empty = await serpapiMapsProvider.search({ query, jobId: "j", userId: "u", limit: 20, cursor: null, isDemoJob: false }, ctx(jsonFetch({ error: "Google hasn't returned any results for this query." }), { SERPAPI_API_KEY: "k" }))
    expect(empty.items).toHaveLength(0)
    await expect(serpapiMapsProvider.search({ query, jobId: "j", userId: "u", limit: 20, cursor: null, isDemoJob: false }, ctx(jsonFetch({ error: "Your account has run out of searches." }), { SERPAPI_API_KEY: "k" }))).rejects.toMatchObject({ kind: "AUTH" })
  })
})

describe("free-tier guard", () => {
  const saved = { ...process.env }
  afterEach(() => {
    process.env = { ...saved }
  })

  it("free mode = FREE/FREE_TIER adapter with no price", () => {
    expect(isFreeMode(geoapifyProvider, {})).toBe(true)
    expect(isFreeMode(geoapifyProvider, { perRawRecord: 0.001 })).toBe(false)
  })
  it("enforces daily/monthly quotas per unit", () => {
    const q = { unit: "requests" as const, perDay: 10, perMonth: 100 }
    expect(quotaDecision(q, "FREE_TIER", { today: 9, month: 50 }, { requests: 1, records: 50 }).allowed).toBe(true)
    expect(quotaDecision(q, "FREE_TIER", { today: 10, month: 50 }, { requests: 1, records: 50 }).reason).toBe("FREE_QUOTA_DAILY")
    expect(quotaDecision(q, "FREE_TIER", { today: 0, month: 100 }, { requests: 1, records: 50 }).reason).toBe("FREE_QUOTA_MONTHLY")
    expect(quotaDecision(null, "FREE_TIER", { today: 0, month: 0 }, { requests: 1, records: 1 }).allowed).toBe(false)
    expect(quotaDecision(null, "FREE", { today: 0, month: 0 }, { requests: 1, records: 1 }).allowed).toBe(true)
  })
  it("shrinks record-based pages to what is left", () => {
    expect(recordsRemaining({ unit: "records", perMonth: 480 }, { today: 0, month: 470 })).toBe(10)
    expect(recordsRemaining({ unit: "requests", perDay: 5 }, { today: 0, month: 0 })).toBeNull()
  })
  it("env overrides the adapter quota", () => {
    process.env.PROVIDER_QUOTA_OSM_OVERPASS_PER_DAY = "5000"
    expect(effectiveQuota(osmOverpassProvider, "osm_overpass")).toMatchObject({ unit: "requests", perDay: 5000 })
  })
  it("a free-mode source is eligible without price or spend caps; a paid one is not", () => {
    // Geoapify (like every non-Outscraper source) is retired: never eligible again.
    expect(checkEligibility({ key: "geoapify", adapterKey: "geoapify", enabled: true } as unknown as SourceProvider)).toEqual({ eligible: false, reasons: ["PROVIDER_RETIRED"] })
    const base = {
      key: "outscraper", adapterKey: "outscraper", enabled: true, isDemo: false, rightsStatus: "APPROVED", permittedUses: ["DISPLAY"], circuitState: "CLOSED", circuitOpenedUntil: null,
      supportedIntents: [], supportedCategories: ["*"], supportedRegions: ["EG"], costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 100,
      dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0,
    } as unknown as SourceProvider
    process.env.OUTSCRAPER_API_KEY = "k"
    expect(checkEligibility(base)).toEqual({ eligible: true, reasons: [] })
    const priced = { ...base, costModel: { perQuery: 0.01 } } as unknown as SourceProvider
    expect(checkEligibility(priced).reasons).toContain("SPEND_CAPS_NOT_SET")
    delete process.env.OUTSCRAPER_API_KEY
  })
})
