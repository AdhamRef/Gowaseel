import type { Prisma } from "@prisma/client"
import { prisma } from "../db"
import { catalog } from "../payments/plans"
import { CATEGORIES, getCategory } from "../taxonomy/categories"
import { getCity, getGovernorate } from "../taxonomy/geo"
import { maskPhone } from "../normalize/phone"
import { PUBLIC_BUSINESS_DATA_LABEL } from "../public/confidential"
import { joinArabic } from "./presentation"
import { planInputsSchema, planPresentationSchema } from "./schema"
import { maskEgyptMobile } from "@/lib/whatsapp"

/**
 * Phase 1 — honest supply hint for the plan reveal (owner decision, Dec 21 2026).
 *
 * The number is what Gomexo ALREADY HOLDS: real, active, non-merged business
 * records stored by earlier campaigns for the plan's business types in its
 * area. It is a floor, not a promise — a paid campaign also searches live
 * sources — and the label says exactly that. Samples are masked here, on the
 * server: a partial name, «010 •••• ••82», never a full number, never a
 * website or exact address. Demo/fixture records are used only when no real
 * record exists, and then everything is flagged `demo: true`.
 */

export type CoverageLevel = "none" | "low" | "medium" | "high"

export interface CoverageSample {
  /** Partially masked business name («مطعم الن•••»). */
  name: string
  type: string | null
  area: string
  /** «010 •••• ••82» — null when the record has no phone. Never the full number. */
  phoneMasked: string | null
  hasWebsite: boolean
  rating: number | null
  /** Customer-facing source label (never a vendor name). */
  source: string
  /** When this record was collected / last checked (ISO). */
  collectedAt: string
}

export interface CoverageEstimate {
  planId: string
  /** true = only demo/fixture records exist for this scope — never show as real supply. */
  demo: boolean
  level: CoverageLevel
  /** Rounded-down band. `min` is always ≤ the real count; `labelAr` is ready to show. */
  band: { min: number; labelAr: string }
  /** Exact stored count (for admins/debugging; the UI should show the band). */
  count: number
  /** When a city is chosen: the same count for the whole governorate (often the more useful number). */
  governorateCount: number | null
  scope: { typesLabel: string; areaLabel: string; categoryKeys: string[]; governorateKey: string; cityKey: string | null }
  /** How the number was computed — show it next to the number. */
  method: "stored_records"
  methodLabelAr: string
  source: "gomexo_database"
  sourceLabelAr: string
  /** Newest collection date among the matching records (ISO), null when none. */
  asOf: string | null
  computedAt: string
  samples: CoverageSample[]
  /** Low/none coverage: the smallest package, so nobody is pushed to buy more than exists. Null otherwise. */
  suggestedPackageKey: string | null
  /** Honest copy for the current level. */
  messageAr: string
}

export const COVERAGE_COPY = {
  methodLabel: "عدد الأنشطة المطابقة اللي جمعناها قبل كده في قاعدة جوميكسو. ده الحد الأدنى، مش وعد بعدد — الحملة كمان بتدوّر في مصادر عامة وقت التشغيل.",
  sourceLabel: "قاعدة جوميكسو",
  demoSource: "بيانات تجريبية",
  band: (min: number) => `+${min.toLocaleString("en-US")} نشاط`,
  bandLow: (count: number) => `أقل من 50 نشاط (${count.toLocaleString("en-US")})`,
  bandNone: "لسه مفيش أنشطة محفوظة للنوع والمنطقة دي",
  message: {
    none: "لسه ماجمعناش أنشطة من النوع ده في المنطقة دي. الحملة هتدوّر في المصادر العامة وقت التشغيل، فابدأ بأصغر باقة لحد ما تشوف النتيجة.",
    low: "التغطية هنا محدودة في قاعدة جوميكسو. الحملة هتدوّر كمان في المصادر العامة وقت التشغيل، بس الأحسن تبدأ بأصغر باقة.",
    medium: "عندنا عدد كويس من الأنشطة المطابقة في المنطقة دي، والحملة بتكمّل من المصادر العامة.",
    high: "المنطقة دي مغطية كويس عندنا.",
  },
} as const

/** Count → level + rounded-down band. Pure. */
export function coverageBand(count: number): { level: CoverageLevel; min: number; labelAr: string } {
  if (count <= 0) return { level: "none", min: 0, labelAr: COVERAGE_COPY.bandNone }
  if (count < 50) return { level: "low", min: count, labelAr: COVERAGE_COPY.bandLow(count) }
  if (count < 300) {
    const min = Math.floor(count / 50) * 50
    return { level: "medium", min, labelAr: COVERAGE_COPY.band(min) }
  }
  const step = count < 1000 ? 100 : count < 10_000 ? 500 : 1000
  const min = Math.floor(count / step) * step
  return { level: "high", min, labelAr: COVERAGE_COPY.band(min) }
}

/** «مطعم النيل الأزرق» → «مطعم الن•••». Keeps ~40% (at least 2 letters), never the whole name. Pure. */
export function maskBusinessName(name: string): string {
  const s = name.replace(/\s+/g, " ").trim()
  if (!s) return "•••"
  const chars = [...s]
  const keep = Math.min(chars.length - 1, Math.max(2, Math.ceil(chars.length * 0.4)))
  if (keep <= 0) return "•••"
  return `${chars.slice(0, keep).join("").trimEnd()}•••`
}

/** Any stored phone → «010 •••• ••82» (mobiles/landlines) or «1••••» (hotlines). Never the full number. Pure. */
export function maskAnyPhone(e164: string | null | undefined): string | null {
  if (!e164) return null
  if (e164.startsWith("EG-HOTLINE:")) return maskPhone(e164)
  return maskEgyptMobile(e164)
}

/** The plan's types + their sub-types (a parent «مطاعم» also counts «مطاعم مشويات»). */
export function expandCategoryKeys(keys: string[]): string[] {
  const set = new Set(keys.filter((k) => !!getCategory(k)))
  for (const c of CATEGORIES) if (c.parent && set.has(c.parent)) set.add(c.key)
  return [...set]
}

const SOURCE_LABELS: Record<string, string> = { demo: COVERAGE_COPY.demoSource, owner_import: COVERAGE_COPY.sourceLabel, local_cache: COVERAGE_COPY.sourceLabel }
const sourceLabelOf = (key: string) => SOURCE_LABELS[key] ?? PUBLIC_BUSINESS_DATA_LABEL

// ------------------------------ Cache ------------------------------

const TTL_MS = 30 * 60_000
const MAX_ENTRIES = 500
type Cached = Omit<CoverageEstimate, "planId">
const cache = new Map<string, { at: number; value: Cached }>()

/** Tests only. */
export function clearCoverageCache() {
  cache.clear()
}

interface Scope {
  categoryKeys: string[]
  governorateKey: string
  cityKey: string | null
  typesLabel: string
  areaLabel: string
}

/** Plan record → coverage scope (from the customer's answers / public presentation; never private config). */
export function scopeOf(plan: { inputs: unknown; presentation: unknown }): Scope | null {
  const inputs = planInputsSchema.safeParse(plan.inputs)
  if (!inputs.success) return null
  const pres = planPresentationSchema.safeParse(plan.presentation)
  const keys = pres.success && pres.data.categories.length ? pres.data.categories.map((c) => c.key) : inputs.data.categoryKeys
  const gov = getGovernorate(inputs.data.governorateKey)
  if (!gov) return null
  const city = inputs.data.cityKey ? getCity(gov.key, inputs.data.cityKey) : null
  const labels = keys.map((k) => getCategory(k)?.ar).filter((x): x is string => !!x)
  return {
    categoryKeys: keys,
    governorateKey: gov.key,
    cityKey: city ? inputs.data.cityKey ?? null : null,
    typesLabel: labels.length ? joinArabic(labels) : inputs.data.customAudience ?? "",
    areaLabel: city ? `${city.ar}، ${gov.ar}` : gov.ar,
  }
}

export async function estimateCoverage(planId: string, scope: Scope, now = new Date()): Promise<CoverageEstimate> {
  const key = JSON.stringify([[...scope.categoryKeys].sort(), scope.governorateKey, scope.cityKey])
  const hit = cache.get(key)
  if (hit && now.getTime() - hit.at < TTL_MS) return { planId, ...hit.value }
  const value = await compute(scope, now)
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string)
  cache.set(key, { at: now.getTime(), value })
  return { planId, ...value }
}

async function compute(scope: Scope, now: Date): Promise<Cached> {
  const keys = expandCategoryKeys(scope.categoryKeys)
  const base = (demo: boolean, withCity: boolean): Prisma.BusinessWhereInput => ({
    isDemo: demo,
    status: "ACTIVE",
    displayRestricted: false,
    categoryKey: { in: keys },
    governorateKey: scope.governorateKey,
    ...(withCity && scope.cityKey ? { cityKey: scope.cityKey } : {}),
  })
  const empty = !keys.length
  let demo = false
  let count = empty ? 0 : await prisma.business.count({ where: base(false, true) })
  let governorateCount = empty || !scope.cityKey ? null : await prisma.business.count({ where: base(false, false) })
  if (!empty && count === 0 && !governorateCount) {
    // No real record at all: fall back to demo/fixture data, clearly flagged.
    const demoCount = await prisma.business.count({ where: base(true, true) })
    if (demoCount > 0) {
      demo = true
      count = demoCount
      governorateCount = scope.cityKey ? await prisma.business.count({ where: base(true, false) }) : null
    }
  }
  const where = base(demo, true)
  const [rows, newest] = count > 0
    ? await Promise.all([
        // Prefer records a customer could actually call; newest first.
        prisma.business.findMany({
          where: { ...where, phones: { isEmpty: false } },
          orderBy: { lastCheckedAt: "desc" },
          take: 3,
          select: { displayName: true, categoryKey: true, governorateKey: true, cityKey: true, phones: true, website: true, sourceRating: true, primarySource: true, lastCheckedAt: true, createdAt: true },
        }),
        prisma.business.findFirst({ where, orderBy: { lastCheckedAt: "desc" }, select: { lastCheckedAt: true } }),
      ])
    : [[], null]
  const band = coverageBand(count)
  const smallest = [...catalog(now)].sort((a, b) => a.priceMinor - b.priceMinor)[0]
  return {
    demo,
    level: band.level,
    band: { min: band.min, labelAr: band.labelAr },
    count,
    governorateCount,
    scope: { typesLabel: scope.typesLabel, areaLabel: scope.areaLabel, categoryKeys: scope.categoryKeys, governorateKey: scope.governorateKey, cityKey: scope.cityKey },
    method: "stored_records",
    methodLabelAr: COVERAGE_COPY.methodLabel,
    source: "gomexo_database",
    sourceLabelAr: demo ? COVERAGE_COPY.demoSource : COVERAGE_COPY.sourceLabel,
    asOf: newest?.lastCheckedAt ? newest.lastCheckedAt.toISOString() : null,
    computedAt: now.toISOString(),
    samples: rows.map((b) => {
      const gov = getGovernorate(b.governorateKey)
      const city = b.cityKey && b.governorateKey ? getCity(b.governorateKey, b.cityKey) : null
      return {
        name: maskBusinessName(b.displayName),
        type: getCategory(b.categoryKey)?.ar ?? null,
        area: [city?.ar, gov?.ar].filter(Boolean).join("، "),
        phoneMasked: maskAnyPhone(b.phones[0]),
        hasWebsite: !!b.website,
        rating: typeof b.sourceRating === "number" ? Math.round(b.sourceRating * 10) / 10 : null,
        source: sourceLabelOf(b.primarySource),
        collectedAt: (b.lastCheckedAt ?? b.createdAt).toISOString(),
      }
    }),
    suggestedPackageKey: band.level === "none" || band.level === "low" ? smallest?.key ?? null : null,
    messageAr: COVERAGE_COPY.message[band.level],
  }
}
