import type { BusinessStatus } from "../providers/types"

/**
 * Provider-independent operating status. Adapters map their own documented
 * status field to `BusinessStatus` (null when the source omits it); this is
 * the internal form stored on the business and used by the scoring rules.
 *
 * A missing status is "unknown" — never "closed".
 */
export const OPERATING_STATUSES = ["operational", "temporarily_closed", "permanently_closed", "unknown"] as const
export type OperatingStatus = (typeof OPERATING_STATUSES)[number]

export function toOperatingStatus(s: BusinessStatus | null | undefined): OperatingStatus {
  switch (s) {
    case "OPERATIONAL":
      return "operational"
    case "CLOSED_TEMPORARILY":
      return "temporarily_closed"
    case "CLOSED_PERMANENTLY":
      return "permanently_closed"
    default:
      return "unknown"
  }
}

/** A stored value (or anything else) → a valid status; unrecognised = unknown. */
export function parseOperatingStatus(v: unknown): OperatingStatus {
  return typeof v === "string" && (OPERATING_STATUSES as readonly string[]).includes(v) ? (v as OperatingStatus) : "unknown"
}
