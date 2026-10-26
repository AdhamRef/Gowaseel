import { INDUSTRIES, type Industry } from "@/content/copy/industries"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"

/**
 * Deterministic ILLUSTRATIVE campaign example for the marketing funnel.
 * Never calls providers or AI, never invents a company name, a result count,
 * a phone number or a company-specific problem. Every rendering of this must
 * carry the «مثال توضيحي» label.
 */
export interface IllustrationInput {
  offer: string
  categoryKey: string | null
  keywords: string | null
  governorateKey: string | null
  industry?: string | null
}

export interface Illustration {
  targetLabel: string
  areaLabel: string
  offer: string
  /** Generic descriptor, e.g. «نشاط من نوع مطاعم في الجيزة» — never a real name. */
  company: string
  relevance: string
  opportunity: string
  opener: string
  /** Matched seller audience when the answers equal one of our examples. */
  industry: Industry | null
}

export function targetLabelOf(categoryKey: string | null | (string | null)[], keywords: string | null) {
  const keys = Array.isArray(categoryKey) ? categoryKey : [categoryKey]
  const names = keys.map((k) => CATEGORIES.find((c) => c.key === k)?.ar).filter(Boolean)
  const label = [...names, ...(names.length && keywords?.trim() ? [keywords.trim()] : [])].join(" + ")
  return label || keywords?.trim() || "الشركات اللي بتستهدفها"
}

export function areaLabelOf(governorateKey: string | null) {
  return GOVERNORATES.find((g) => g.key === governorateKey)?.ar ?? "منطقتك"
}

/** The industry whose example matches these answers exactly (offer + target). */
function matchExample(i: IllustrationInput): Industry | null {
  const byOffer = INDUSTRIES.find((x) => x.example.offer === i.offer.trim())
  if (!byOffer) return null
  const e = byOffer.example
  const sameTarget = (e.targetCategoryKey && e.targetCategoryKey === i.categoryKey) || (e.targetKeywords && e.targetKeywords === i.keywords?.trim())
  return sameTarget ? byOffer : null
}

export function buildIllustration(i: IllustrationInput): Illustration {
  const offer = i.offer.trim() || "خدمتك"
  const targetLabel = targetLabelOf(i.categoryKey, i.keywords)
  const areaLabel = areaLabelOf(i.governorateKey)
  const ex = matchExample(i)
  if (ex && ex.example.governorateKey === i.governorateKey) {
    return { targetLabel, areaLabel, offer, company: ex.example.sampleCompany, relevance: ex.example.relevance, opportunity: ex.example.opportunity, opener: ex.example.opener, industry: ex }
  }
  return {
    targetLabel,
    areaLabel,
    offer,
    company: `نشاط من نوع «${targetLabel}» في ${areaLabel}`,
    relevance: `«${offer}» ممكن يكون مناسب لـ${targetLabel} حسب طبيعة شغلها — ده استنتاج عام من نوع النشاط، مش معلومة عن شركة بعينها.`,
    opportunity: `اعرض «${offer}» بزاوية بتربطه بطريقة شغل ${targetLabel} اليومية، وابدأ بسؤال عن وضعهم الحالي بدل عرض مباشر.`,
    opener: `أهلاً، إحنا بنقدم ${offer} لـ${targetLabel} في ${areaLabel}. تحب أبعتلك فكرة مختصرة ممكن تفيدكم؟`,
    industry: ex,
  }
}

/** «مطاعم» / «6 أكتوبر، الجيزة» labels for a saved campaign draft. */
export function draftLabels(d: { categoryKey: string | null; keywords: string | null; governorateKey: string | null; cityKey: string | null }) {
  const gov = areaLabelOf(d.governorateKey)
  const city = GOVERNORATES.find((g) => g.key === d.governorateKey)?.cities.find((c) => c.key === d.cityKey)
  return { target: targetLabelOf(d.categoryKey, d.keywords), area: city && city.ar !== gov ? `${city.ar}، ${gov}` : gov }
}
