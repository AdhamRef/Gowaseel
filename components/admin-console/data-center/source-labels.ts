/**
 * Admin-only vendor names for data sources. Never import this from customer
 * code: customers only ever see the neutral label (server/public/confidential.ts).
 */
export const SOURCE_LABELS: Record<string, string> = {
  outscraper: "خرائط جوجل (Outscraper)",
  owner_import: "استيراد مرخّص",
  yellowpages_eg: "الصفحات الصفراء (متوقف)",
  google_places: "Google Places (متوقف)",
  apify: "Apify (متوقف)",
  serpapi_maps: "SerpApi (متوقف)",
  geoapify: "Geoapify (متوقف)",
  osm_overpass: "OpenStreetMap (متوقف)",
  local_cache: "قاعدة البيانات",
}
