import type { Tone } from "@/lib/client/format"

export const ROLE_LABELS: Record<string, string> = { CLIENT: "عميل", OPERATOR: "مشغّل", ADMIN: "أدمن" }

export const ACCOUNT_STATUS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "نشط", tone: "success" },
  SUSPENDED: { label: "متعلّق", tone: "danger" },
  DELETED: { label: "محذوف", tone: "neutral" },
}

export const ENROLLMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: "مفعّل", tone: "success" },
  REVOKED: { label: "اتسحب", tone: "neutral" },
}

export const ENROLLMENT_SOURCE: Record<string, string> = { PAID_ORDER: "طلب مدفوع", ADMIN_GRANT: "منحة من الإدارة" }

export const SUPPRESSION_KINDS = ["PHONE", "DOMAIN", "EMAIL", "BUSINESS_UID"] as const
export type SuppressionKind = (typeof SUPPRESSION_KINDS)[number]
export const SUPPRESSION_KIND_LABELS: Record<SuppressionKind, string> = {
  PHONE: "رقم تليفون",
  DOMAIN: "دومين موقع",
  EMAIL: "إيميل",
  BUSINESS_UID: "معرّف النشاط",
}

export const CONTACT_TOPIC_LABELS: Record<string, string> = {
  GENERAL: "عام",
  SUPPORT: "دعم",
  OPT_OUT: "طلب إزالة",
  PRIVACY: "خصوصية",
  PAYMENT_DISPUTE: "مشكلة دفع",
  LEAD_REPLACEMENT: "استبدال رقم",
}
