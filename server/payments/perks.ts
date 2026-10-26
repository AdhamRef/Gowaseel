import type { CreditPackage } from "@prisma/client"

/**
 * Plan perks (Oct 2026 pricing). Stored as optional CreditPackage fields so
 * old packages read as "no perks", and snapshotted on the order at checkout
 * so later admin edits never change what a customer already bought.
 */
export const LIBRARY_LEVELS = ["NONE", "BASIC", "FULL"] as const
export type LibraryAccess = (typeof LIBRARY_LEVELS)[number]

export interface PackagePerks {
  tagline: string | null
  featured: boolean
  libraryAccess: LibraryAccess
  replacementGuarantee: boolean
  prioritySupport: boolean
  /** «1000 بدل 500»: the credits the same plan used to give; null when no live offer. */
  offer: { compareAtCredits: number; endsAt: Date | null } | null
}

type PerkFields = Pick<CreditPackage, "credits" | "tagline" | "featured" | "compareAtCredits" | "offerEndsAt" | "libraryAccess" | "replacementGuarantee" | "prioritySupport">

export function libraryLevel(v: unknown): LibraryAccess {
  return v === "BASIC" || v === "FULL" ? v : "NONE"
}

export function libraryRank(v: LibraryAccess) {
  return LIBRARY_LEVELS.indexOf(v)
}

export function packagePerks(p: PerkFields, now = new Date()): PackagePerks {
  const live = p.compareAtCredits != null && p.compareAtCredits > 0 && p.compareAtCredits < p.credits && (!p.offerEndsAt || p.offerEndsAt > now)
  return {
    tagline: p.tagline?.trim() || null,
    featured: p.featured === true,
    libraryAccess: libraryLevel(p.libraryAccess),
    replacementGuarantee: p.replacementGuarantee === true,
    prioritySupport: p.prioritySupport === true,
    offer: live ? { compareAtCredits: p.compareAtCredits!, endsAt: p.offerEndsAt ?? null } : null,
  }
}

/** What goes into PaymentOrder.itemSnapshot (plain JSON). */
export function perksSnapshot(p: PerkFields) {
  const k = packagePerks(p)
  return { libraryAccess: k.libraryAccess, replacementGuarantee: k.replacementGuarantee, prioritySupport: k.prioritySupport }
}

/** Snapshot → perks (orders made before this change have none). */
export function snapshotPerks(snap: unknown) {
  const s = (snap ?? {}) as { libraryAccess?: unknown; replacementGuarantee?: unknown; prioritySupport?: unknown }
  return { libraryAccess: libraryLevel(s.libraryAccess), replacementGuarantee: s.replacementGuarantee === true, prioritySupport: s.prioritySupport === true }
}
