import { buildIllustration, targetLabelOf, areaLabelOf, type Illustration } from "@/lib/public/illustration"
import { getCity, getGovernorate } from "@/server/taxonomy/geo"

/**
 * Deterministic ILLUSTRATIVE preview for a drafted campaign (pure — used by
 * /start/preview). No provider/AI calls, no real company names, no result
 * counts, no phone numbers: only the SHAPE of what a campaign delivers.
 */
export interface PreviewInput {
  offer: string
  categoryKey: string | null
  keywords: string | null
  governorateKey: string | null
  cityKey: string | null
}

export interface PreviewRow {
  /** Generic descriptor, e.g. «مطاعم — مثال 1». */
  label: string
  area: string
  hasPhone: boolean
  hasWebsite: boolean
  hasAddress: boolean
}

export interface CampaignPreview {
  targetLabel: string
  areaLabel: string
  rows: PreviewRow[]
  lead: Illustration
}

const ORDINALS = ["1", "2", "3", "4"]
/** Fixed availability patterns: shows that contact data varies per company. */
const AVAILABILITY = [
  { hasPhone: true, hasWebsite: true, hasAddress: true },
  { hasPhone: true, hasWebsite: false, hasAddress: true },
  { hasPhone: true, hasWebsite: false, hasAddress: false },
  { hasPhone: false, hasWebsite: true, hasAddress: false },
]

/** Place names inside the chosen area (real geography, never company names). */
function areasFor(govKey: string | null, cityKey: string | null): string[] {
  const gov = getGovernorate(govKey)
  if (!gov) return ["منطقتك"]
  const city = getCity(govKey, cityKey)
  if (city) {
    const districts = (city.districts ?? []).map((d) => `${d.ar}، ${gov.ar}`)
    return districts.length ? districts : [city.ar === gov.ar ? gov.ar : `${city.ar}، ${gov.ar}`]
  }
  const cities = gov.cities.map((c) => (c.ar === gov.ar ? gov.ar : `${c.ar}، ${gov.ar}`))
  return cities.length ? cities : [gov.ar]
}

export function buildCampaignPreview(i: PreviewInput): CampaignPreview {
  const targetLabel = targetLabelOf(i.categoryKey, i.keywords)
  const city = getCity(i.governorateKey, i.cityKey)
  const areaLabel = city && city.ar !== getGovernorate(i.governorateKey)?.ar ? `${city.ar}، ${areaLabelOf(i.governorateKey)}` : areaLabelOf(i.governorateKey)
  const areas = areasFor(i.governorateKey, i.cityKey)
  const rows = AVAILABILITY.map((a, n) => ({ label: `${targetLabel} — مثال ${ORDINALS[n]}`, area: areas[n % areas.length], ...a }))
  const lead = buildIllustration({ offer: i.offer, categoryKey: i.categoryKey, keywords: i.keywords, governorateKey: i.governorateKey })
  return { targetLabel, areaLabel, rows, lead: { ...lead, areaLabel } }
}
