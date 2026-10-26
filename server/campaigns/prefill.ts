import { CATEGORIES, MAX_TYPES, resolveCategory } from "../taxonomy/categories"
import { MAX_SEARCH_TERMS } from "../search/query"
import { GOVERNORATES, getCity, getDistrict, getGovernorate, resolveGeoFromText } from "../taxonomy/geo"

/**
 * Prefill for the campaign builder from URL params (templates, the home
 * prompt `q`, onboarding, old /dashboard/search links). Every key is
 * re-validated against the taxonomy; unknown values are dropped.
 */
export interface CampaignPrefill {
  intent: "BUSINESS" | "INDIVIDUAL"
  mode: "AI_PROSPECTING" | "BASIC" | "PREVIEW" | null
  profileId: string | null
  /** What the visitor sells (from the public funnel); empty when not given. */
  offer: string
  categoryKey: string | null
  /** All targeted types from the link (main one first); [] when none. */
  categoryKeys: string[]
  keywords: string
  /** Search keywords from the link, in order; null = use the type's suggestions. */
  searchTerms: string[] | null
  governorateKey: string | null
  cityKey: string | null
  districtKey: string | null
  count: number
  requirePhone: boolean
  requireWebsite: boolean
  fromPrompt: string | null
  welcome: boolean
  /** True when the link already carries targeting (skip straight past "who/where"). */
  prefilled: boolean
  /** Opened from the public funnel (/start/continue): answers already saved. */
  fromFunnel: boolean
  /** Back from a payment order (from=order): resume the saved campaign. */
  fromOrder: boolean
  /** Builder step to open at: 3 ("how many / mode") for step=how, 4 (review) for step=review — only with a profile (or data-only/individual) and complete targeting. */
  startStep: number
  /** Deep-research count and campaign name (resume links). */
  research: number
  campaignName: string
}

type Params = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export function parseCampaignPrefill(sp: Params): CampaignPrefill {
  const q = (one(sp.q) ?? "").trim().slice(0, 120)
  let categoryKey = one(sp.category) ?? null
  if (categoryKey && !CATEGORIES.some((c) => c.key === categoryKey)) categoryKey = null
  let gov = one(sp.gov) ?? null
  if (gov && !GOVERNORATES.some((g) => g.key === gov)) gov = null
  let city = gov && getCity(gov, one(sp.city)) ? one(sp.city)! : null
  let district = gov && city && getDistrict(gov, city, one(sp.district)) ? one(sp.district)! : null
  let keywords = (one(sp.keywords) ?? "").trim().slice(0, 120)
  const terms = (one(sp.terms) ?? "").split("|").map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => t.length >= 2 && t.length <= 60)

  // Free-text prompt: map onto the taxonomy, keep the rest as keywords.
  if (q) {
    const cat = resolveCategory(q)
    const geo = resolveGeoFromText(q)
    if (!categoryKey && cat) categoryKey = cat
    if (!gov && geo.governorateKey && getGovernorate(geo.governorateKey)) {
      gov = geo.governorateKey
      city = geo.cityKey
      district = geo.districtKey
    }
    if (!cat && !keywords) keywords = q
  }

  const count = Number(one(sp.count))
  const research = Number(one(sp.research) ?? 0)
  const rawMode = one(sp.mode)
  const profile = one(sp.profile)
  const profileId = profile && /^[a-f0-9]{24}$/.test(profile) ? profile : null
  const types = [...new Set([...(categoryKey ? [categoryKey] : []), ...(one(sp.types) ?? "").split("|").filter((k) => CATEGORIES.some((c) => c.key === k))])].slice(0, MAX_TYPES)
  if (!categoryKey && types.length) categoryKey = types[0]
  const prefilled = !!(categoryKey || keywords) && !!gov
  return {
    intent: one(sp.intent) === "INDIVIDUAL" ? "INDIVIDUAL" : "BUSINESS",
    mode: rawMode === "BASIC" || rawMode === "PREVIEW" || rawMode === "AI_PROSPECTING" ? rawMode : null,
    profileId,
    offer: (one(sp.offer) ?? "").replace(/\s+/g, " ").trim().slice(0, 300),
    categoryKey,
    categoryKeys: types,
    keywords,
    searchTerms: terms.length ? [...new Set(terms)].slice(0, MAX_SEARCH_TERMS) : null,
    governorateKey: gov,
    cityKey: city,
    districtKey: district,
    count: Number.isInteger(count) && count >= 1 && count <= 1000 ? count : 50,
    requirePhone: one(sp.phone) === "1",
    requireWebsite: one(sp.web) === "1",
    fromPrompt: q || null,
    welcome: one(sp.welcome) === "1",
    prefilled,
    fromFunnel: one(sp.from) === "start",
    fromOrder: one(sp.from) === "order",
    startStep: prefilled && (profileId || one(sp.intent) === "INDIVIDUAL" || rawMode === "BASIC") ? (one(sp.step) === "review" ? 4 : one(sp.step) === "how" ? 3 : 0) : 0,
    research: Number.isInteger(research) && research >= 0 && research <= 1000 ? research : 0,
    campaignName: (one(sp.name) ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
  }
}
