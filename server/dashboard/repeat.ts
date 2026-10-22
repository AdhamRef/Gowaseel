import { getCategory } from "../taxonomy/categories"
import { getGovernorate } from "../taxonomy/geo"
import { builderLink } from "../campaigns/resume"

/**
 * Repeat-campaign suggestions (spec §12 «جرّبت تستهدف مطاعم في القاهرة؟…») —
 * pure, unit-tested. Built ONLY from the customer's own past campaigns and
 * the target types they put in their own business profile; never suggests a
 * combination they already ran, never claims results.
 */
export interface PastCampaign {
  intent: "BUSINESS" | "INDIVIDUAL"
  productMode: "AI_PROSPECTING" | "BASIC"
  categoryKey: string | null
  keywords: string | null
  governorateKey: string | null
  requestedCount: number
  fulfilledCount: number
  requirePhone: boolean
  profileId: string | null
  offer: string | null
}

export interface ProfileTargets {
  id: string
  targetCategories: string[]
}

export interface RepeatSuggestion {
  kind: "newArea" | "newTarget"
  targetLabel: string
  areaLabel: string
  /** Only for newArea: where they ran it before. */
  fromAreaLabel: string | null
  href: string
}

/** Neighbouring / commercially close governorates, nearest first. */
export const NEARBY: Record<string, string[]> = {
  cairo: ["giza", "qalyubia", "alexandria"],
  giza: ["cairo", "qalyubia", "faiyum"],
  qalyubia: ["cairo", "giza", "sharqia"],
  alexandria: ["beheira", "cairo", "gharbia"],
  sharqia: ["qalyubia", "dakahlia", "ismailia"],
  dakahlia: ["gharbia", "damietta", "sharqia"],
  gharbia: ["dakahlia", "monufia", "kafr-el-sheikh"],
  monufia: ["gharbia", "qalyubia", "giza"],
  beheira: ["alexandria", "gharbia", "kafr-el-sheikh"],
  ismailia: ["port-said", "suez", "sharqia"],
  "port-said": ["ismailia", "damietta"],
  suez: ["ismailia", "cairo"],
  damietta: ["dakahlia", "port-said"],
  faiyum: ["beni-suef", "giza"],
  "beni-suef": ["faiyum", "minya"],
  minya: ["beni-suef", "asyut"],
  asyut: ["minya", "sohag"],
  sohag: ["asyut", "qena"],
  qena: ["luxor", "sohag"],
  luxor: ["qena", "aswan"],
  aswan: ["luxor"],
}
const FALLBACK = ["cairo", "giza", "alexandria"]

const key = (target: string, gov: string) => `${target}@${gov}`
const targetOf = (c: { categoryKey: string | null; keywords: string | null }) => c.categoryKey ?? (c.keywords?.trim() ? `kw:${c.keywords.trim()}` : null)
const labelOfTarget = (c: { categoryKey: string | null; keywords: string | null }) => getCategory(c.categoryKey)?.ar ?? c.keywords?.trim() ?? ""

export function repeatSuggestions(past: PastCampaign[], profiles: ProfileTargets[], max = 3): RepeatSuggestion[] {
  const usable = past.filter((c) => c.intent === "BUSINESS" && c.governorateKey && getGovernorate(c.governorateKey) && targetOf(c) && c.fulfilledCount > 0)
  const done = new Set(past.filter((c) => c.governorateKey && targetOf(c)).map((c) => key(targetOf(c)!, c.governorateKey!)))
  const out: RepeatSuggestion[] = []
  const seen = new Set<string>()
  const push = (s: RepeatSuggestion, k: string) => {
    if (out.length >= max || seen.has(k) || done.has(k)) return
    seen.add(k)
    out.push(s)
  }

  for (const c of usable) {
    const gov = c.governorateKey!
    const target = targetOf(c)!
    const base = {
      intent: "BUSINESS" as const,
      mode: c.productMode,
      profileId: c.profileId,
      offer: c.offer,
      categoryKey: c.categoryKey,
      keywords: c.categoryKey ? null : c.keywords,
      governorateKey: gov,
      cityKey: null,
      districtKey: null,
      count: c.requestedCount,
      requirePhone: c.requirePhone,
      requireWebsite: false,
      research: 0,
      campaignName: null,
    }
    const step = c.profileId || c.productMode === "BASIC" ? "how" : "review"

    // 1) Same offer and target, a nearby area they haven't tried.
    const newGov = [...(NEARBY[gov] ?? []), ...FALLBACK].find((g) => g !== gov && !done.has(key(target, g)) && !seen.has(key(target, g)))
    if (newGov) {
      push(
        {
          kind: "newArea",
          targetLabel: labelOfTarget(c),
          areaLabel: getGovernorate(newGov)!.ar,
          fromAreaLabel: getGovernorate(gov)!.ar,
          href: builderLink({ ...base, governorateKey: newGov }, { step, from: "repeat" }),
        },
        key(target, newGov),
      )
    }

    // 2) Same offer and area, another target type from THEIR profile.
    const profile = profiles.find((p) => p.id === c.profileId)
    for (const cat of profile?.targetCategories ?? []) {
      if (cat === c.categoryKey || !getCategory(cat)) continue
      push(
        {
          kind: "newTarget",
          targetLabel: getCategory(cat)!.ar,
          areaLabel: getGovernorate(gov)!.ar,
          fromAreaLabel: null,
          href: builderLink({ ...base, categoryKey: cat, keywords: null }, { step, from: "repeat" }),
        },
        key(cat, gov),
      )
      break
    }
    if (out.length >= max) break
  }
  return out
}
