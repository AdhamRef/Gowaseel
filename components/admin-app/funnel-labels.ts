import type { FunnelEvent } from "@/server/analytics/events"

/** Every funnel event in the owner's words. Typed by the event list, so a new event cannot ship unnamed. */
export const EVENT_LABELS: Record<FunnelEvent, string> = {
  landing_page_view: "فتح الموقع",
  primary_cta_click: "ضغط على الزرار الأساسي",
  onboarding_started: "بدأ يجهّز حملته",
  onboarding_step_completed: "خلّص خطوة في التجهيز",
  campaign_configured: "حدّد عملاءه ومنطقته",
  preview_viewed: "شاف المعاينة",
  registration_completed: "عمل حساب",
  package_viewed: "شاف الباقات",
  package_selected: "اختار باقة",
  payment_started: "عمل طلب دفع",
  payment_proof_submitted: "رفع صورة التحويل",
  payment_approved: "التحويل اتقبل",
  first_campaign_completed: "أول حملة مدفوعة خلصت",
  first_export_completed: "نزّل أول ملف",
  repeat_purchase_completed: "اشترى تاني",
  business_details_completed: "كتب بيانات نشاطه",
  location_selected: "اختار المنطقة",
  targeting_objective_selected: "اختار هدفه",
  ai_configuration_started: "الخطة بدأت تتجهّز",
  ai_configuration_completed: "الخطة جهزت",
  ai_configuration_failed: "تجهيز الخطة فشل",
  strategy_viewed: "شاف خطته",
  campaign_generation_started: "الحملة بدأت",
  faq_opened: "فتح سؤال في الموقع",
  lead_status_changed: "تابع أول عميل",
  whatsapp_opted_in: "وافق على رسايل واتساب",
}

/** «من ← إلى» in the same words as the steps. */
export const KPI_LABELS: Record<string, string> = {
  landingToOnboarding: "فتح الموقع ← بدأ يجهّز",
  onboardingToConfigured: "بدأ يجهّز ← حدّد عملاءه",
  strategyToRegistration: "شاف خطته ← عمل حساب",
  strategyToApproved: "شاف خطته ← دفع",
  proofToApproved: "رفع الصورة ← اتقبلت",
  registrationToPayment: "عمل حساب ← طلب دفع",
  paymentToApproved: "طلب دفع ← اتقبل",
  approvedToFirstCampaign: "دفع ← أول حملة خلصت",
  approvedToActivated: "دفع ← تابع أول عميل",
}

export const eventLabel = (k: string) => EVENT_LABELS[k as FunnelEvent] ?? "حدث تاني"
export const kpiLabel = (k: string) => KPI_LABELS[k] ?? "مؤشر تاني"
