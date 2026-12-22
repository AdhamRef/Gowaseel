/**
 * Campaign builder steps (WP5, app-ux D3): WHO + WHERE first, then count and
 * mode, then review. The business profile is only needed for AI messages and
 * is asked inline on the "how" step, never before the customer picks a target.
 * Pure, unit-tested (tests/unit/wp5-builder.test.ts).
 */

export type BuilderMode = "AI_PROSPECTING" | "BASIC" | "PREVIEW"

export const BUILDER_STEPS = [
  { key: "target", title: "مين وفين" },
  { key: "how", title: "العدد والنوع" },
  { key: "review", title: "راجع وابدأ" },
] as const

export type BuilderStepKey = (typeof BUILDER_STEPS)[number]["key"]

/**
 * Map the prefill's legacy step index (0 goal · 3 how · 4 review, from
 * server/campaigns/prefill.ts) onto the 3-step builder. A link or prompt that
 * already carries type + area opens on "how" (the who/where screen stays one tap back).
 */
export function builderStartStep(initial: { startStep: number; prefilled: boolean }): number {
  if (initial.startStep >= 4) return 2
  if (initial.startStep === 3) return 1
  return initial.prefilled ? 1 : 0
}

/** AI messages are the only thing that needs «بتبيع إيه». */
export function needsOffer(intent: "BUSINESS" | "INDIVIDUAL", mode: BuilderMode): boolean {
  return intent === "BUSINESS" && mode === "AI_PROSPECTING"
}

export interface ReadinessInput {
  intent: "BUSINESS" | "INDIVIDUAL"
  mode: BuilderMode
  hasType: boolean
  hasGovernorate: boolean
  /** A saved profile is selected for this campaign. */
  hasProfile: boolean
  offer: string
  quickName: string
  quickOffer: string
}

/** Offer is ready: not needed, or the saved profile has an offer, or the inline quick profile is filled. */
export function offerReady(i: ReadinessInput): boolean {
  if (!needsOffer(i.intent, i.mode)) return true
  return i.hasProfile ? i.offer.trim().length >= 3 : i.quickName.trim().length >= 2 && i.quickOffer.trim().length >= 3
}

/** Per-step readiness, in BUILDER_STEPS order. */
export function stepReadiness(i: ReadinessInput): [boolean, boolean, boolean] {
  return [i.hasType && i.hasGovernorate, offerReady(i), true]
}

/** Create the quick profile only at launch, and only for AI campaigns without a saved profile. */
export function shouldCreateQuickProfile(i: Pick<ReadinessInput, "intent" | "mode" | "hasProfile">): boolean {
  return needsOffer(i.intent, i.mode) && !i.hasProfile
}

/** Credits → clients («عميل») for display; never shows «كريدت». */
export function creditsToClients(credits: number, creditsPerRecord: number): number {
  return Math.floor(Math.max(0, credits) / Math.max(1, creditsPerRecord))
}

/** The preview mode card shows only when the free trial is switched on (Law 181 honesty, FUNNEL 0.3). */
export function previewModeVisible(trialOn: boolean): boolean {
  return trialOn
}
