import type { SearchJobStatus } from "@prisma/client"
import { AppError } from "../errors"

/**
 * Allowed SearchJob status transitions.
 *  QUEUED  -> RUNNING | CANCELLED | FAILED
 *  RUNNING -> COMPLETED | PARTIAL | FAILED | CANCELLED | QUEUED (retry/requeue after crash)
 *  PARTIAL / COMPLETED / FAILED / CANCELLED are terminal.
 */
const TRANSITIONS: Record<SearchJobStatus, SearchJobStatus[]> = {
  QUEUED: ["RUNNING", "CANCELLED", "FAILED"],
  RUNNING: ["COMPLETED", "PARTIAL", "FAILED", "CANCELLED", "QUEUED"],
  PARTIAL: [],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
}

export const TERMINAL_STATUSES: SearchJobStatus[] = ["PARTIAL", "COMPLETED", "FAILED", "CANCELLED"]

export function canTransition(from: SearchJobStatus, to: SearchJobStatus) {
  return TRANSITIONS[from].includes(to)
}

export function assertTransition(from: SearchJobStatus, to: SearchJobStatus) {
  if (!canTransition(from, to)) {
    throw new AppError("INVALID_TRANSITION", `لا يمكن تغيير حالة البحث من ${from} إلى ${to}`, { from, to })
  }
}

export function isTerminal(s: SearchJobStatus) {
  return TERMINAL_STATUSES.includes(s)
}

export const JOB_STATUS_LABELS_AR: Record<SearchJobStatus, string> = {
  QUEUED: "في الطابور",
  RUNNING: "شغال",
  PARTIAL: "خلصت بعدد أقل",
  COMPLETED: "اكتمل",
  FAILED: "فشل",
  CANCELLED: "اتلغى",
}
