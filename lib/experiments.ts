/**
 * In-house A/B experiments (decision D8) — pure, used by the middleware
 * (assignment), server pages (render the variant) and the tracker (`variants`
 * on every event). One first-party cookie, `gw_exp`, e.g. "headline:A|ctaCopy:B".
 * Winners are judged on APPROVED paid conversions, never clicks alone.
 *
 * Dec 2026 CRO pass: the old `hero` / `cta` tests were retired and replaced by
 * `headline` / `ctaCopy` (new copy in both arms), so old and new data never mix.
 * Old cookie entries are ignored by parseVariants; old events keep their raw key.
 */
export const EXPERIMENTS = {
  /** Experiment A — hero headline: outcome-led (A) vs mechanism-led (B) (HERO_VARIANTS). */
  headline: ["A", "B"],
  /** Experiment B — primary CTA wording (CTA_VARIANTS). */
  ctaCopy: ["A", "B"],
  /**
   * Experiment C — primary button colour: A = trust blue (#3B67D6),
   * B = deep green (#0E837D, "go"/growth, stands out from the blue links).
   * Applied before first paint by the inline script in app/layout.tsx.
   */
  color: ["A", "B"],
} as const

/** Admin labels (funnel report). */
export const EXPERIMENT_LABELS: Record<keyof typeof EXPERIMENTS, string> = {
  headline: "A — العنوان (ديسمبر 2026)",
  ctaCopy: "B — كلام الزرار (ديسمبر 2026)",
  color: "C — لون الزرار",
}

export type ExperimentKey = keyof typeof EXPERIMENTS
export type Variants = { [K in ExperimentKey]: (typeof EXPERIMENTS)[K][number] }

export const EXP_MAX_AGE_DAYS = 180

export function parseVariants(raw: string | null | undefined): Partial<Variants> {
  const out: Partial<Record<ExperimentKey, string>> = {}
  if (!raw) return out as Partial<Variants>
  for (const part of decodeURIComponent(raw).split("|")) {
    const [k, v] = part.split(":")
    if (k in EXPERIMENTS && (EXPERIMENTS[k as ExperimentKey] as readonly string[]).includes(v)) out[k as ExperimentKey] = v
  }
  return out as Partial<Variants>
}

export function serializeVariants(v: Variants) {
  return (Object.keys(EXPERIMENTS) as ExperimentKey[]).map((k) => `${k}:${v[k]}`).join("|")
}

/** Keep existing assignments; assign missing experiments uniformly at random. */
export function assignVariants(existing: Partial<Variants>, rand: () => number = Math.random): { variants: Variants; changed: boolean } {
  let changed = false
  const out = { ...existing } as Record<ExperimentKey, string>
  for (const k of Object.keys(EXPERIMENTS) as ExperimentKey[]) {
    if (!out[k]) {
      const arms = EXPERIMENTS[k]
      out[k] = arms[Math.min(arms.length - 1, Math.floor(rand() * arms.length))]
      changed = true
    }
  }
  return { variants: out as Variants, changed }
}
