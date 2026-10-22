import type { LeadInput, ProfileInput } from "./prompt"
import type { LeadInsightOutput } from "./schema"

/**
 * Template output for DEMO campaigns only (fixture businesses, no API call).
 * Every row is saved with isMock=true and the UI labels it "تجريبي". It is
 * never used for real customer data.
 */
export function mockInsight(profile: ProfileInput, lead: LeadInput): LeadInsightOutput {
  const category = lead.category ?? "النشاط ده"
  return {
    leadRef: lead.ref,
    opportunityAngle: `[تجريبي] ${category} ممكن يكون عميل مناسب لـ«${profile.offer}» حسب طبيعة النشاط بشكل عام.`,
    relevanceReason: `[تجريبي] ده نص توضيحي لشكل التحليل — في الحملات الحقيقية بيتولد من بيانات النشاط وبيانات شركتك.`,
    suggestedService: profile.services[0] ?? profile.offer,
    conversationAngle: "[تجريبي] ابدأ بسؤال بسيط عن الوضع الحالي عندهم بدل ما تبدأ بعرض.",
    whatsappMessage: `أهلاً، معاك ${profile.businessName}. إحنا بنقدم ${profile.offer}، وحبيت أسأل لو ده ممكن يفيدكم؟ (رسالة تجريبية)`,
    emailSubject: `[تجريبي] ${profile.offer}`,
    emailOpening: null,
    evidence: [{ claim: `[تجريبي] تصنيف النشاط: ${category}`, sourceUrl: null, evidenceType: "OBSERVED" }],
    limitations: ["دي بيانات وتحليل تجريبي للعرض فقط ومش حقيقية."],
    insufficientEvidence: true,
  }
}
