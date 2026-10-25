/**
 * Source policy: new business discovery uses Outscraper only.
 *
 * Retired sources keep their SourceProvider rows and the businesses they
 * produced (purchase history, exports), but they can never serve a new job,
 * be enabled again, or be routed to — not even as a fallback.
 */
export const RETIRED_ADAPTER_KEYS = ["yellowpages_eg", "google_places", "apify", "serpapi_maps", "geoapify", "osm_overpass"] as const

export function isRetiredAdapter(adapterKey: string): boolean {
  return (RETIRED_ADAPTER_KEYS as readonly string[]).includes(adapterKey)
}

/** Sources whose stored records the cache may re-serve to new campaigns. */
export const CACHE_REUSABLE_SOURCES = ["outscraper", "owner_import"] as const
