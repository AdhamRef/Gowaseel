/**
 * Data-engine confidentiality. Customer-facing text, API responses, exports
 * and AI output must never name the vendors or methods behind Gomexo's data.
 * Google *sign-in* is a login method, not a data source, so "جوجل" alone is
 * allowed; the maps/places products are not.
 */
export const PROVIDER_NAME_RE =
  /outscraper|google[\s-]*(maps|places)|maps\.google|خرائط\s*(جوجل|google)|جوجل\s*ماب|serp\s*api|apify|geoapify|openstreetmap|overpass|yellow\s*pages|الصفحات\s*الصفراء|scrap(e|er|ers|ing)|سكراب/i

export function mentionsProvider(text: string): boolean {
  return PROVIDER_NAME_RE.test(text)
}

/** What customers see instead of a vendor name. */
export const PUBLIC_BUSINESS_DATA_LABEL = "بيانات أعمال عامة"
