import { nameSimilarity } from "../normalize/arabic"

/**
 * Conservative identity resolution. Never merges on a single shared value
 * (phone/domain can be shared by franchise branches). Distinct locations
 * stay distinct. Ambiguous candidates go to admin review.
 */

export interface IdentityCandidate {
  id: string
  displayName: string
  categoryKey: string | null
  governorateKey: string | null
  cityKey: string | null
  districtKey: string | null
  lat: number | null
  lng: number | null
  phones: string[]
  domain: string | null
}

export type IdentityIncoming = Omit<IdentityCandidate, "id">

export type IdentityDecision =
  | { action: "MATCH"; businessId: string; score: number }
  | { action: "NEW" }
  | { action: "NEW_WITH_REVIEW"; candidateId: string; score: number; signals: Record<string, unknown> }

export const AUTO_MERGE_THRESHOLD = 0.85
export const REVIEW_THRESHOLD = 0.5
const SAME_PLACE_METERS = 150
const DIFFERENT_BRANCH_METERS = 300

export function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371e3
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

export function scoreCandidate(inc: IdentityIncoming, c: IdentityCandidate) {
  const nameSim = nameSimilarity(inc.displayName, c.displayName)
  const sharedPhone = inc.phones.some((p) => c.phones.includes(p))
  const sameDomain = !!inc.domain && inc.domain === c.domain
  const sameCategory = !!inc.categoryKey && inc.categoryKey === c.categoryKey
  const distance = inc.lat !== null && inc.lng !== null && c.lat !== null && c.lng !== null
    ? haversineMeters({ lat: inc.lat, lng: inc.lng }, { lat: c.lat, lng: c.lng })
    : null
  const sameDistrict = !!inc.districtKey && inc.districtKey === c.districtKey
  const differentDistrict = !!inc.districtKey && !!c.districtKey && inc.districtKey !== c.districtKey
  const differentCity = !!inc.cityKey && !!c.cityKey && inc.cityKey !== c.cityKey

  let score = nameSim * 0.45
  if (sharedPhone) score += 0.2
  if (sameDomain) score += 0.15
  if (sameCategory) score += 0.05
  if (distance !== null) score += distance <= SAME_PLACE_METERS ? 0.15 : distance > DIFFERENT_BRANCH_METERS ? -0.3 : 0
  else if (sameDistrict) score += 0.1
  if (differentCity) score -= 0.3

  const distinctBranch = (distance !== null && distance > DIFFERENT_BRANCH_METERS) || differentDistrict || differentCity
  return {
    score: Math.max(0, Math.min(1, score)),
    signals: { nameSim, sharedPhone, sameDomain, sameCategory, distance, sameDistrict, differentDistrict, differentCity, distinctBranch },
    nameSim,
    distance,
    sharedPhone,
    sameDistrict,
    distinctBranch,
  }
}

export function resolveIdentity(inc: IdentityIncoming, candidates: IdentityCandidate[]): IdentityDecision {
  let best: { c: IdentityCandidate; s: ReturnType<typeof scoreCandidate> } | null = null
  for (const c of candidates) {
    const s = scoreCandidate(inc, c)
    if (!best || s.score > best.s.score) best = { c, s }
  }
  if (!best) return { action: "NEW" }
  const { c, s } = best
  const strongLocation = (s.distance !== null && s.distance <= SAME_PLACE_METERS) || (s.distance === null && s.sameDistrict && s.sharedPhone)
  if (!s.distinctBranch && s.score >= AUTO_MERGE_THRESHOLD && s.nameSim >= 0.8 && strongLocation) {
    return { action: "MATCH", businessId: c.id, score: s.score }
  }
  if (s.score >= REVIEW_THRESHOLD && !s.distinctBranch) {
    return { action: "NEW_WITH_REVIEW", candidateId: c.id, score: s.score, signals: s.signals }
  }
  return { action: "NEW" }
}
