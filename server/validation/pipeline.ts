import type { Business, Prisma } from "@prisma/client"
import type { SearchConfig } from "../config/defaults"
import type { CanonicalQuery } from "../search/query"
import type { NormalizedBusiness } from "../discovery/normalize"
import { assessActivity, assessContactability, assessMatch, decideLead, type ActivityAssessment, type ContactAssessment, type LeadControls, type LeadDecision, type MatchAssessment, type MatchInput } from "./assess"
import { checkPhones, type PhoneCheck } from "./phone"
import type { ReviewCheckStatus } from "./reviews"
import { parseOperatingStatus, toOperatingStatus, type OperatingStatus } from "./status"
import type { WebsiteStatus } from "./website"

/**
 * Glue between the worker and the validation rules: gathers the evidence for
 * one lead (fresh source data + what is stored on the business), runs the
 * three assessments and the delivery decision, and shapes what gets stored.
 */

export type StoredValidation = Pick<
  Business,
  | "operatingStatus" | "operatingStatusSource" | "operatingStatusAt" | "sourceRating" | "sourceReviewCount"
  | "latestReviewAt" | "reviewCheckedAt" | "reviewEvidenceSource" | "reviewCheckStatus"
  | "websiteCheckStatus" | "websiteCheckDetail" | "websiteCheckedAt"
>

export interface ReviewState {
  status: ReviewCheckStatus
  latestReviewAt: Date | null
  checkedAt: Date | null
  source: string | null
  /** Retrieved in this run (store it) vs read back from the business. */
  fresh: boolean
}

export interface WebsiteState {
  status: WebsiteStatus
  detail: string | null
  checkedAt: Date | null
  fresh: boolean
}

export interface LeadEvidence {
  status: OperatingStatus
  statusSource: string | null
  statusAt: Date | null
  /** The status came from this fetch (vs a stored, older report). */
  statusFresh: boolean
  rating: number | null
  reviewCount: number | null
  review: ReviewState | null
  website: WebsiteState | null
  phoneChecks: PhoneCheck[]
}

function storedReview(b: StoredValidation | null | undefined): ReviewState | null {
  if (!b?.reviewCheckStatus) return null
  return { status: b.reviewCheckStatus as ReviewCheckStatus, latestReviewAt: b.latestReviewAt, checkedAt: b.reviewCheckedAt, source: b.reviewEvidenceSource, fresh: false }
}

function storedWebsite(b: StoredValidation | null | undefined): WebsiteState | null {
  if (!b?.websiteCheckStatus) return null
  return { status: b.websiteCheckStatus as WebsiteStatus, detail: b.websiteCheckDetail, checkedAt: b.websiteCheckedAt, fresh: false }
}

/**
 * Evidence for a record fetched now. When the source omits the status this
 * fetch says nothing new: an earlier stored report (with its own, older
 * timestamp) is used, else it stays unknown — never "closed".
 */
export function evidenceFromFresh(nb: NormalizedBusiness, source: string, stored: StoredValidation | null | undefined, now = new Date()): LeadEvidence {
  const fresh = toOperatingStatus(nb.attributes.businessStatus)
  const keepStored = fresh === "unknown" && !!stored?.operatingStatus
  return {
    status: keepStored ? parseOperatingStatus(stored!.operatingStatus) : fresh,
    statusSource: keepStored ? stored!.operatingStatusSource : fresh === "unknown" ? null : source,
    statusAt: keepStored ? stored!.operatingStatusAt : fresh === "unknown" ? null : now,
    statusFresh: !keepStored && fresh !== "unknown",
    rating: nb.attributes.rating ?? stored?.sourceRating ?? null,
    reviewCount: nb.attributes.reviewCount ?? stored?.sourceReviewCount ?? null,
    review: storedReview(stored),
    website: storedWebsite(stored),
    phoneChecks: checkPhones(nb.phones, now),
  }
}

/** Evidence for a stored business (cache hits): only what was recorded earlier. */
export function evidenceFromStored(b: Business, now = new Date()): LeadEvidence {
  return {
    status: parseOperatingStatus(b.operatingStatus),
    statusSource: b.operatingStatusSource,
    statusAt: b.operatingStatusAt,
    statusFresh: false,
    rating: b.sourceRating,
    reviewCount: b.sourceReviewCount,
    review: storedReview(b),
    website: storedWebsite(b),
    phoneChecks: checkPhones(b.phones, now),
  }
}

export interface LeadSubject extends MatchInput {
  phones: string[]
  website: string | null
  emails: string[]
  socialLinks: string[]
}

export function subjectFromNormalized(nb: NormalizedBusiness): LeadSubject {
  return {
    displayName: nb.displayName, rawCategories: nb.rawCategories, categoryKey: nb.categoryKey, categoryFromQuery: nb.categoryFromQuery,
    governorateKey: nb.geo.governorateKey, cityKey: nb.geo.cityKey, districtKey: nb.geo.districtKey, geoFromQuery: nb.geoFromQuery,
    phones: nb.phones, website: nb.website, emails: nb.emails, socialLinks: nb.socialLinks,
  }
}

export function subjectFromBusiness(b: Business): LeadSubject {
  return {
    displayName: b.displayName, rawCategories: b.rawCategories, categoryKey: b.categoryKey, categoryFromQuery: false,
    governorateKey: b.governorateKey, cityKey: b.cityKey, districtKey: b.districtKey, geoFromQuery: false,
    phones: b.phones, website: b.website, emails: b.emails, socialLinks: b.socialLinks,
  }
}

export function leadControls(query: CanonicalQuery, cfg: SearchConfig): LeadControls {
  const f = query.filters ?? null
  return {
    includeTemporarilyClosed: !!f?.includeTemporarilyClosed || !!f?.statuses?.includes("CLOSED_TEMPORARILY"),
    excludeUnknownStatus: !!f?.excludeUnknownStatus,
    minActivity: f?.minActivity ?? "any",
    minMatchScore: cfg.minMatchScore,
    minContactabilityScore: cfg.minContactabilityScore,
    lowMatchThreshold: cfg.lowMatchThreshold,
  }
}

export interface LeadAssessment {
  evidence: LeadEvidence
  activity: ActivityAssessment
  contact: ContactAssessment
  match: MatchAssessment
  decision: LeadDecision
}

export function assessLead(subject: LeadSubject, ev: LeadEvidence, query: CanonicalQuery, cfg: SearchConfig, now = new Date()): LeadAssessment {
  const activity = assessActivity(
    {
      status: ev.status, statusSource: ev.statusSource, statusAt: ev.statusAt, reviewCount: ev.reviewCount, rating: ev.rating,
      review: ev.review && ev.review.status !== "SKIPPED" ? ev.review : null,
      website: ev.website,
    },
    { statusMaxAgeDays: cfg.statusMaxAgeDays, reviewRecentDays: cfg.reviewRecentDays },
    now,
  )
  const contact = assessContactability({ phoneChecks: ev.phoneChecks, website: subject.website, websiteCheck: ev.website, emails: subject.emails, socialLinks: subject.socialLinks })
  const match = assessMatch(subject, {
    categoryKey: query.categoryKey, categoryKeys: query.categoryKeys, governorateKey: query.governorateKey, cityKey: query.cityKey, districtKey: query.districtKey,
    keywords: query.keywords, includeTerms: query.filters?.includeTerms,
  })
  const decision = decideLead({ status: ev.status, activity, match, contact }, leadControls(query, cfg))
  return { evidence: ev, activity, contact, match, decision }
}

/** Fields written on the business (evidence + business-level scores). Skipped checks write nothing. */
export function businessValidationData(a: LeadAssessment, now = new Date()): Prisma.BusinessUpdateInput {
  const ev = a.evidence
  const data: Prisma.BusinessUpdateInput = {
    activityConfidence: a.activity.state,
    contactabilityScore: a.contact.score,
    phoneChecks: ev.phoneChecks as unknown as Prisma.InputJsonValue,
    validationEvidence: {
      activity: { state: a.activity.state, reasons: a.activity.reasons, evidence: a.activity.evidence },
      contactability: { score: a.contact.score, reasons: a.contact.reasons, channels: a.contact.channels },
    } as unknown as Prisma.InputJsonValue,
    validatedAt: now,
  }
  if (ev.statusFresh) {
    data.operatingStatus = ev.status
    data.operatingStatusSource = ev.statusSource
    data.operatingStatusAt = ev.statusAt
  }
  if (ev.rating !== null) data.sourceRating = ev.rating
  if (ev.reviewCount !== null) data.sourceReviewCount = ev.reviewCount
  if (ev.review?.fresh && ev.review.status !== "SKIPPED") {
    data.reviewCheckStatus = ev.review.status
    data.reviewCheckedAt = ev.review.checkedAt
    data.reviewEvidenceSource = ev.review.source
    // A failed/empty check never erases a date retrieved earlier.
    if (ev.review.latestReviewAt) data.latestReviewAt = ev.review.latestReviewAt
  }
  if (ev.website?.fresh) {
    data.websiteCheckStatus = ev.website.status
    data.websiteCheckDetail = ev.website.detail
    data.websiteCheckedAt = ev.website.checkedAt
  }
  return data
}

/** Per-delivery snapshot (the match score depends on this campaign's targeting). */
export function resultValidationData(a: LeadAssessment) {
  return {
    matchScore: a.match.score,
    activityConfidence: a.activity.state,
    contactabilityScore: a.contact.score,
    qualityTier: a.decision.tier,
    validation: {
      match: { score: a.match.score, reasons: a.match.reasons },
      activity: { state: a.activity.state, reasons: a.activity.reasons },
      contactability: { score: a.contact.score, reasons: a.contact.reasons },
      tierReasons: a.decision.tierReasons,
    } as Prisma.InputJsonValue,
  }
}
