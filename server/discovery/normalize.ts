import { normalizeName } from "../normalize/arabic"
import { normalizeEgyptPhone } from "../normalize/phone"
import { isSocialUrl, normalizeDomain, normalizeEmail, normalizeUrl } from "../normalize/url"
import { mapProviderCategories } from "../taxonomy/categories"
import { resolveGeoFromText, type ResolvedGeo } from "../taxonomy/geo"
import type { CanonicalQuery } from "../search/query"
import type { RawBusiness, SourceAttributes } from "../providers/types"

export interface NormalizedBusiness {
  externalId: string | null
  displayName: string
  normalizedName: string
  categoryKey: string | null
  /** The source categories didn't map: the category is the searched one (match evidence, not a fact). */
  categoryFromQuery: boolean
  rawCategories: string[]
  geo: ResolvedGeo
  geoFromQuery: boolean
  address: string | null
  lat: number | null
  lng: number | null
  website: string | null
  domain: string | null
  phones: string[]
  emails: string[]
  socialLinks: string[]
  closed: boolean
  /** Source-provided rating / review count / status / owner-claimed flag (unknown = null). */
  attributes: SourceAttributes
}

/**
 * Normalize one provider record. Geo comes from the record's own address
 * when resolvable; otherwise the query geo is used and flagged lower-confidence.
 */
export function normalizeRaw(raw: RawBusiness, query: CanonicalQuery, opts: { isDemo: boolean }): NormalizedBusiness {
  const displayName = raw.name.trim().slice(0, 200)
  let website = normalizeUrl(raw.website)
  const socialLinks = raw.socialLinks.map(normalizeUrl).filter((x): x is string => !!x)
  if (website && isSocialUrl(website)) {
    socialLinks.push(website)
    website = null
  }
  const phones = opts.isDemo
    ? raw.phones.filter((p) => p.startsWith("DEMO-"))
    : [...new Set(raw.phones.map((p) => normalizeEgyptPhone(p)?.e164).filter((x): x is string => !!x))]
  const emails = [...new Set(raw.emails.map(normalizeEmail).filter((x): x is string => !!x))]

  let geo = resolveGeoFromText(raw.address)
  let geoFromQuery = false
  if (!geo.governorateKey) {
    geo = { governorateKey: query.governorateKey, cityKey: query.cityKey, districtKey: query.districtKey }
    geoFromQuery = true
  }
  const mappedCategory = mapProviderCategories(raw.categories)
  return {
    externalId: raw.externalId,
    displayName,
    normalizedName: normalizeName(displayName),
    categoryKey: mappedCategory ?? query.categoryKey,
    categoryFromQuery: !mappedCategory,
    rawCategories: raw.categories.slice(0, 10),
    geo,
    geoFromQuery,
    address: raw.address?.slice(0, 300) ?? null,
    lat: raw.lat,
    lng: raw.lng,
    website,
    domain: opts.isDemo ? null : normalizeDomain(website),
    phones,
    emails,
    socialLinks: [...new Set(socialLinks)].slice(0, 10),
    closed: !!raw.permanentlyClosed,
    attributes: raw.attributes ?? {},
  }
}
