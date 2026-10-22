import { getCity, getDistrict, getGovernorate } from "../taxonomy/geo"
import { num, providerFetch } from "./http"

/**
 * Shared geocoder for adapters that need coordinates (Overpass, Geoapify,
 * SerpApi). Governorate centres are built in (no network). Cities/districts
 * are resolved with Nominatim (OpenStreetMap) — free, but its usage policy
 * requires an identifying User-Agent, at most 1 request/second and caching —
 * and fall back to the governorate centre when lookup fails.
 * NOMINATIM_URL can point at a self-hosted instance.
 */

export interface GeoPoint {
  lat: number
  lng: number
  /** Search radius that roughly covers the area, in metres. */
  radiusM: number
  level: "governorate" | "city" | "district"
  source: "builtin" | "nominatim" | "fallback"
}

/** Approximate centres of the 27 governorates (capital cities). */
export const GOVERNORATE_CENTERS: Record<string, { lat: number; lng: number; radiusM: number }> = {
  cairo: { lat: 30.0444, lng: 31.2357, radiusM: 22000 },
  giza: { lat: 30.0131, lng: 31.2089, radiusM: 20000 },
  alexandria: { lat: 31.2001, lng: 29.9187, radiusM: 20000 },
  qalyubia: { lat: 30.466, lng: 31.1858, radiusM: 20000 },
  sharqia: { lat: 30.5877, lng: 31.502, radiusM: 25000 },
  dakahlia: { lat: 31.0409, lng: 31.3785, radiusM: 20000 },
  gharbia: { lat: 30.7865, lng: 31.0004, radiusM: 20000 },
  monufia: { lat: 30.5526, lng: 31.009, radiusM: 20000 },
  beheira: { lat: 31.0341, lng: 30.4682, radiusM: 25000 },
  "kafr-el-sheikh": { lat: 31.1107, lng: 30.9388, radiusM: 20000 },
  damietta: { lat: 31.4175, lng: 31.8144, radiusM: 15000 },
  "port-said": { lat: 31.2653, lng: 32.3019, radiusM: 12000 },
  ismailia: { lat: 30.5965, lng: 32.2715, radiusM: 15000 },
  suez: { lat: 29.9668, lng: 32.5498, radiusM: 15000 },
  faiyum: { lat: 29.3084, lng: 30.8428, radiusM: 20000 },
  "beni-suef": { lat: 29.0661, lng: 31.0994, radiusM: 20000 },
  minya: { lat: 28.1099, lng: 30.7503, radiusM: 20000 },
  asyut: { lat: 27.1783, lng: 31.1859, radiusM: 20000 },
  sohag: { lat: 26.5591, lng: 31.6957, radiusM: 20000 },
  qena: { lat: 26.1551, lng: 32.716, radiusM: 20000 },
  luxor: { lat: 25.6872, lng: 32.6396, radiusM: 15000 },
  aswan: { lat: 24.0889, lng: 32.8998, radiusM: 15000 },
  "red-sea": { lat: 27.2579, lng: 33.8116, radiusM: 20000 },
  "south-sinai": { lat: 27.9158, lng: 34.33, radiusM: 20000 },
  "north-sinai": { lat: 31.1316, lng: 33.7984, radiusM: 15000 },
  matrouh: { lat: 31.3543, lng: 27.2373, radiusM: 15000 },
  "new-valley": { lat: 25.439, lng: 30.5586, radiusM: 15000 },
}

const RADIUS = { city: 9000, district: 3500 }
const CACHE_TTL_MS = 30 * 86400_000
const cache = new Map<string, { point: GeoPoint; at: number }>()
let lastNominatimCall = 0

export function userAgent(): string {
  const contact = process.env.NOMINATIM_EMAIL || process.env.SUPPORT_EMAIL || ""
  return `Gowasel/1.0 (business discovery${contact ? `; ${contact}` : ""})`
}

export interface GeoQuery {
  governorateKey: string
  cityKey: string | null
  districtKey: string | null
}

/** Resolve a taxonomy location to a point + radius. Never throws. */
export async function geocodeArea(q: GeoQuery, opts: { fetchImpl: typeof fetch; signal?: AbortSignal }): Promise<GeoPoint | null> {
  const gov = getGovernorate(q.governorateKey)
  const base = GOVERNORATE_CENTERS[q.governorateKey]
  if (!gov || !base) return null
  const govPoint: GeoPoint = { ...base, level: "governorate", source: "builtin" }
  const city = getCity(q.governorateKey, q.cityKey)
  const district = getDistrict(q.governorateKey, q.cityKey, q.districtKey)
  // A city that shares the governorate's name (e.g. Cairo/Cairo) adds nothing.
  if (!district && (!city || city.en === gov.en)) return govPoint

  const level = district ? "district" : "city"
  const key = [q.governorateKey, q.cityKey, q.districtKey].join("|")
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.point

  const text = [district?.en, city && city.en !== gov.en ? city.en : null, gov.en, "Egypt"].filter(Boolean).join(", ")
  try {
    const wait = lastNominatimCall + 1100 - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastNominatimCall = Date.now()
    const baseUrl = (process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org").replace(/\/$/, "")
    const params = new URLSearchParams({ q: text, format: "jsonv2", limit: "1", countrycodes: "eg" })
    if (process.env.NOMINATIM_EMAIL) params.set("email", process.env.NOMINATIM_EMAIL)
    const res = (await providerFetch(opts.fetchImpl, `${baseUrl}/search?${params}`, {
      method: "GET",
      headers: { "User-Agent": userAgent(), "Accept-Language": "en" },
      timeoutMs: 8000,
      parentSignal: opts.signal,
    })) as Array<Record<string, unknown>>
    const first = Array.isArray(res) ? res[0] : null
    const lat = num(first?.lat)
    const lng = num(first?.lon)
    if (lat !== null && lng !== null) {
      const point: GeoPoint = { lat, lng, radiusM: RADIUS[level], level, source: "nominatim" }
      cache.set(key, { point, at: Date.now() })
      return point
    }
  } catch {
    /* fall through to the governorate centre */
  }
  return { ...govPoint, source: "fallback" }
}

/** Test hook. */
export function clearGeocodeCache() {
  cache.clear()
  lastNominatimCall = 0
}
