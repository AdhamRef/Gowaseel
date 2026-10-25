import { createHash } from "crypto"
import { getCategory } from "../../taxonomy/categories"
import { getCity, getDistrict, getGovernorate } from "../../taxonomy/geo"
import type { DiscoveryProvider, ProviderPage, RawBusiness } from "../types"

/**
 * DEMO fixture provider — for development, onboarding and tests ONLY.
 * Every record is fictitious and visibly labeled «تجريبي». Phones are
 * non-dialable placeholders (prefixed DEMO-) and websites use the reserved
 * example.com domain, so no real person or business is ever represented.
 * Generation is deterministic per query so results are reproducible, and it
 * intentionally includes duplicates and incomplete rows to exercise dedupe
 * and qualification.
 */

const NAME_PARTS = ["النخيل", "الأمل", "النيل", "الصفوة", "المستقبل", "الريادة", "الواحة", "الفجر", "الهرم", "القمة", "الياسمين", "الندى", "السلام", "البركة", "الزهور", "المدينة"]

function rng(seed: string) {
  let h = createHash("sha256").update(seed).digest()
  let i = 0
  return () => {
    if (i >= h.length - 4) {
      h = createHash("sha256").update(h).digest()
      i = 0
    }
    const v = h.readUInt32BE(i) / 0xffffffff
    i += 4
    return v
  }
}

/** Total fixtures available for a query (deterministic, 25..120). */
export function demoPoolSize(seed: string) {
  return 25 + Math.floor(rng(`${seed}:size`)() * 96)
}

export function generateDemoBusinesses(seed: string, categoryKey: string | null, geo: { governorateKey: string; cityKey: string | null; districtKey: string | null }, keywords: string | null): RawBusiness[] {
  const cat = getCategory(categoryKey)
  const gov = getGovernorate(geo.governorateKey)
  const city = getCity(geo.governorateKey, geo.cityKey)
  const districts = geo.districtKey
    ? [getDistrict(geo.governorateKey, geo.cityKey, geo.districtKey)!]
    : city?.districts ?? gov?.cities.flatMap((c) => c.districts ?? []) ?? []
  const label = cat?.ar ?? keywords ?? "نشاط"
  const total = demoPoolSize(seed)
  const r = rng(seed)
  const out: RawBusiness[] = []
  for (let i = 0; i < total; i++) {
    const d = districts.length ? districts[Math.floor(r() * districts.length)] : null
    const part = NAME_PARTS[Math.floor(r() * NAME_PARTS.length)]
    const singular = cat?.providerTerms.ar ?? label
    const name = `[تجريبي] ${singular} ${part} ${i + 1}`
    const hasPhone = r() > 0.15
    const hasWebsite = r() > 0.55
    const slug = `demo-${createHash("md5").update(`${seed}:${i}`).digest("hex").slice(0, 8)}`
    const address = [d?.ar, city?.ar, gov?.ar].filter(Boolean).join("، ") || null
    const baseLat = 30.0444 + (r() - 0.5) * 0.2
    const baseLng = 31.2357 + (r() - 0.5) * 0.2
    out.push({
      externalId: slug,
      name,
      categories: [cat?.en ?? "business"],
      address,
      lat: baseLat,
      lng: baseLng,
      phones: hasPhone ? [`DEMO-${String(1000 + i).padStart(4, "0")}`] : [],
      website: hasWebsite ? `https://${slug}.example.com` : null,
      emails: [],
      socialLinks: [],
    })
    // ~8% duplicates (same external id) to exercise dedupe.
    if (r() < 0.08) out.push({ ...out[out.length - 1] })
  }
  return out
}

export const demoProvider: DiscoveryProvider = {
  capabilities: {
    adapterKey: "demo",
    pricing: { model: "FREE", summary: "Generated fixtures — no vendor, no cost." },
    displayName: "Demo fixtures (تجريبي)",
    isDemo: true,
    regions: ["EG"],
    categories: ["*"],
    intents: ["INDIVIDUAL", "BUSINESS"],
    fields: ["name", "category", "address", "phone(placeholder)", "website(example.com)", "coordinates"],
    maxPageSize: 50,
    supportsPaging: true,
    requiresCredentials: false,
    credentialEnvVars: [],
    rightsSummary: "Fictitious generated data owned by Gowasel. Safe for development and demos. Must never be presented as real.",
    defaultRights: {
      contentUses: ["DISPLAY", "EXPORT", "REUSE", "CACHE"],
      identifierUses: ["DISPLAY", "EXPORT", "REUSE", "CACHE"],
      contentRetentionDays: 30,
      displayRestricted: false,
      attribution: "بيانات تجريبية — مش حقيقية",
    },
    // Demo rows carry no source attributes: filters run locally and unknown values pass.
    filterSupport: { minRating: "LOCAL", minReviews: "LOCAL", statuses: "LOCAL", verified: "LOCAL", excludeTerms: "LOCAL", includeTerms: "LOCAL" },
  },

  async search(input): Promise<ProviderPage> {
    const q = input.query
    const seed = `${q.categoryKey}|${q.keywordsNormalized}|${q.governorateKey}|${q.cityKey}|${q.districtKey}`
    const all = generateDemoBusinesses(seed, q.categoryKey, q, q.keywords)
    const offset = input.cursor ? Number(input.cursor) || 0 : 0
    const items = all.slice(offset, offset + input.limit)
    const next = offset + items.length
    return {
      items,
      nextCursor: next < all.length ? String(next) : null,
      usage: { requests: 1, queries: 1, rawRecords: items.length, detailCalls: 0, enrichmentCalls: 0, runs: 1, vendorReportedCost: 0 },
    }
  },

  async healthCheck() {
    return { ok: true, message: "demo provider is always available", latencyMs: 0 }
  },
}
