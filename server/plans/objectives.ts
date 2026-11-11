import type { Objective } from "./schema"

/**
 * Customer-facing criteria a plan can apply. Each maps to a lead filter the
 * search pipeline already implements (server/discovery/filters.ts).
 */
export type PlanCriterion = "requirePhone" | "operationalOnly" | "preferNoWebsite" | "preferWebsite" | "preferRated" | "preferVerified"

/**
 * The targeting priority → criteria. Deterministic: the AI never chooses
 * filters. Preferences only ORDER results; the only hard conditions are a
 * listed phone and excluding businesses the source marks closed. Low ratings
 * or few reviews are never used as a signal (they don't prove a business needs anything).
 */
export const OBJECTIVE_CRITERIA: Record<Objective, PlanCriterion[]> = {
  best_fit: ["requirePhone", "operationalOnly", "preferVerified"],
  digital_growth: ["requirePhone", "operationalOnly", "preferNoWebsite"],
  established: ["requirePhone", "operationalOnly", "preferRated"],
  broad_reach: ["requirePhone"],
}

/** Rating that "preferRated" ranks first (prefer mode — never excludes). */
export const PREFERRED_MIN_RATING = 4
