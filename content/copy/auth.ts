/**
 * Registration / sign-in copy (Phase 4). Signup continues the campaign the
 * visitor configured on /start — say so, and never ask the questions again.
 */
export const AUTH = {
  signupTitle: "اعمل حسابك",
  signupTitleWithDraft: "اعمل حسابك وكمّل حملتك",
  signupLead: "مجاني، وفيه معاينة مجانية بنتايج حقيقية محدودة قبل ما تدفع أي حاجة.",
  draftEyebrow: "حملتك محفوظة",
  draftLine: (target: string, area: string) => `بعد ما تعمل حسابك هنكمّل حملة: ${target} في ${area}`,
  draftOffer: (offer: string) => `اللي بتبيعه: ${offer}`,
  draftSigninLine: (target: string, area: string) => `بعد الدخول هنكمّل حملة: ${target} في ${area}`,
  draftEdit: "عدّل الحملة",
  consentLabel: "موافق على",
  consentRequired: "علّم على الموافقة على الشروط وسياسة الخصوصية الأول.",
  google: "التسجيل بحساب جوجل",
  submit: "اعمل الحساب وكمّل",
  submitNoDraft: "اعمل الحساب",
  creating: "جاري إنشاء الحساب...",
} as const
