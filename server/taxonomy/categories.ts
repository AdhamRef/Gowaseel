import { normalizeName } from "../normalize/arabic"

/**
 * Business category taxonomy with Arabic/English synonyms. `providerTerms`
 * are the search phrases sent to discovery providers (EN + AR).
 */
export interface Category {
  key: string
  ar: string
  en: string
  synonyms: string[]
  providerTerms: { ar: string; en: string }
}

export const CATEGORIES: Category[] = [
  { key: "restaurants", ar: "مطاعم", en: "Restaurants", synonyms: ["مطعم", "اكل", "restaurant", "food", "فود"], providerTerms: { ar: "مطعم", en: "restaurant" } },
  { key: "cafes", ar: "كافيهات", en: "Cafes", synonyms: ["كافيه", "قهوة", "كافية", "cafe", "coffee shop"], providerTerms: { ar: "كافيه", en: "cafe" } },
  { key: "software-companies", ar: "شركات برمجيات", en: "Software companies", synonyms: ["برمجة", "سوفت وير", "software", "it company", "تكنولوجيا", "شركة برمجة", "تطوير تطبيقات", "web development"], providerTerms: { ar: "شركة برمجيات", en: "software company" } },
  { key: "marketing-agencies", ar: "وكالات تسويق", en: "Marketing agencies", synonyms: ["تسويق", "ديجيتال ماركتنج", "marketing agency", "advertising agency", "اعلان"], providerTerms: { ar: "وكالة تسويق", en: "marketing agency" } },
  { key: "real-estate", ar: "شركات عقارات", en: "Real estate", synonyms: ["عقارات", "تسويق عقاري", "real estate", "مطور عقاري", "real estate developer", "سمسار"], providerTerms: { ar: "شركة عقارات", en: "real estate agency" } },
  { key: "factories", ar: "مصانع", en: "Factories", synonyms: ["مصنع", "factory", "manufacturer", "تصنيع", "manufacturing"], providerTerms: { ar: "مصنع", en: "factory" } },
  { key: "clinics", ar: "عيادات", en: "Clinics", synonyms: ["عيادة", "clinic", "دكتور", "medical center", "مركز طبي"], providerTerms: { ar: "عيادة", en: "clinic" } },
  { key: "dental-clinics", ar: "عيادات أسنان", en: "Dental clinics", synonyms: ["اسنان", "عيادة اسنان", "dentist", "dental", "dental clinic"], providerTerms: { ar: "عيادة أسنان", en: "dental clinic" } },
  { key: "pharmacies", ar: "صيدليات", en: "Pharmacies", synonyms: ["صيدلية", "pharmacy"], providerTerms: { ar: "صيدلية", en: "pharmacy" } },
  { key: "gyms", ar: "جيمات", en: "Gyms", synonyms: ["جيم", "gym", "fitness", "نادي رياضي"], providerTerms: { ar: "جيم", en: "gym" } },
  { key: "schools", ar: "مدارس", en: "Schools", synonyms: ["مدرسة", "school", "international school"], providerTerms: { ar: "مدرسة", en: "school" } },
  { key: "training-centers", ar: "مراكز تدريب", en: "Training centers", synonyms: ["كورسات", "سنتر", "training center", "academy", "اكاديمية"], providerTerms: { ar: "مركز تدريب", en: "training center" } },
  { key: "law-firms", ar: "مكاتب محاماة", en: "Law firms", synonyms: ["محامي", "محاماة", "law firm", "lawyer"], providerTerms: { ar: "مكتب محاماة", en: "law firm" } },
  { key: "accounting-firms", ar: "مكاتب محاسبة", en: "Accounting firms", synonyms: ["محاسب", "محاسبة", "accounting", "audit"], providerTerms: { ar: "مكتب محاسبة", en: "accounting firm" } },
  { key: "hotels", ar: "فنادق", en: "Hotels", synonyms: ["فندق", "hotel"], providerTerms: { ar: "فندق", en: "hotel" } },
  { key: "beauty-salons", ar: "صالونات تجميل", en: "Beauty salons", synonyms: ["كوافير", "بيوتي", "salon", "beauty center", "spa"], providerTerms: { ar: "صالون تجميل", en: "beauty salon" } },
  { key: "car-services", ar: "مراكز صيانة سيارات", en: "Car services", synonyms: ["ميكانيكي", "صيانة سيارات", "car repair", "auto service"], providerTerms: { ar: "مركز صيانة سيارات", en: "car repair" } },
  { key: "furniture-stores", ar: "معارض أثاث", en: "Furniture stores", synonyms: ["اثاث", "موبيليا", "furniture"], providerTerms: { ar: "معرض أثاث", en: "furniture store" } },
  { key: "logistics", ar: "شركات شحن ولوجستيات", en: "Logistics & shipping", synonyms: ["شحن", "لوجستيات", "shipping", "logistics", "courier"], providerTerms: { ar: "شركة شحن", en: "logistics company" } },
  { key: "printing", ar: "مطابع", en: "Printing", synonyms: ["مطبعة", "طباعة", "printing", "print shop"], providerTerms: { ar: "مطبعة", en: "printing press" } },
  { key: "construction", ar: "شركات مقاولات", en: "Construction", synonyms: ["مقاولات", "مقاول", "contracting", "construction company"], providerTerms: { ar: "شركة مقاولات", en: "construction company" } },
  { key: "supermarkets", ar: "سوبر ماركت", en: "Supermarkets", synonyms: ["ماركت", "هايبر", "supermarket", "grocery"], providerTerms: { ar: "سوبر ماركت", en: "supermarket" } },
]

export function getCategory(key: string | null | undefined) {
  return CATEGORIES.find((c) => c.key === key) ?? null
}

/** Map free text (AR/EN, variants) to a category key, or null. */
export function resolveCategory(text: string | null | undefined): string | null {
  if (!text) return null
  const hay = ` ${normalizeName(text)} `
  let best: { key: string; len: number } | null = null
  for (const c of CATEGORIES) {
    for (const term of [c.ar, c.en, c.key.replace(/-/g, " "), ...c.synonyms]) {
      const t = normalizeName(term)
      if (t && hay.includes(` ${t} `) && (!best || t.length > best.len)) best = { key: c.key, len: t.length }
    }
  }
  return best?.key ?? null
}

/** Map provider category strings (e.g. Google types) to our taxonomy. */
export function mapProviderCategories(raw: string[]): string | null {
  for (const r of raw) {
    const k = resolveCategory(r.replace(/_/g, " "))
    if (k) return k
  }
  return null
}
