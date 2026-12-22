/**
 * Registration / sign-in copy (WP3, Direction B). Signup continues the plan the
 * visitor made on /start — say so, and never ask the questions again.
 * Vocabulary: «خطة» = the free thing before payment, «حملة» = the paid run.
 */
export const AUTH = {
  signupTitle: "اعمل حسابك",
  signupTitleWithDraft: "احفظ خطتك وكمّل",
  /** Gated on caps.trial: never promise a free preview while it is off (Law 181/2018). */
  signupLead: (trialSize: number) =>
    trialSize > 0
      ? `حساب ببلاش. بعده تشوف أول ${trialSize} عميل حقيقي من حملتك قبل ما تدفع.`
      : "حساب ببلاش عشان نحفظ خطتك. مش هتدفع حاجة غير لما تختار رصيد عملاء.",
  draftEyebrow: "خطتك محفوظة",
  draftLine: (target: string, area: string) => `هنكمّل خطتك: ${target} في ${area}`,
  draftOffer: (offer: string) => `اللي بتبيعه: ${offer}`,
  draftSigninLine: (target: string, area: string) => `بعد الدخول هنكمّل خطتك: ${target} في ${area}`,
  draftEdit: "عدّل الخطة",
  /** Desktop side panel: the saved plan as a statement. */
  panel: {
    title: "خطتك المحفوظة",
    meta: "ببلاش · محفوظة على الجهاز ده",
    types: "العملاء",
    area: "المنطقة",
    offer: "بتبيع",
    package: "الرصيد",
    after: "بعد الحساب",
    afterValue: "تختار رصيدك وتدفع مرة واحدة",
    note: "مش هتدفع حاجة دلوقتي. الحساب بيحفظ خطتك بس.",
    emptyTitle: "ليه تعمل حساب؟",
    emptyMeta: "جوميكسو",
    empty: [
      { label: "الخطة", value: "ببلاش" },
      { label: "الدفع", value: "مرة واحدة" },
      { label: "الاشتراك", value: "مفيش" },
      { label: "الرصيد", value: "مالوش تاريخ انتهاء" },
    ],
    emptyCta: "جهّز خطتك ببلاش",
  },
  consentLabel: "موافق على",
  consentRequired: "علّم على الموافقة على الشروط وسياسة الخصوصية الأول.",
  /** Clickwrap line right under the submit button. */
  termsLine: "لما تعمل حسابك تبقى موافق على",
  termsGoogleLine: "لما تكمّل بجوجل تبقى موافق على",
  terms: "الشروط",
  privacy: "سياسة الخصوصية",
  acceptableUse: "الاستخدام المقبول",
  google: "كمّل بحساب جوجل",
  submit: "احفظ خطتي واعمل حسابي",
  submitNoDraft: "اعمل الحساب",
  creating: "بنعمل حسابك…",
  nameLabel: "اسمك",
  namePlaceholder: "مثلًا: أحمد محمود",
  emailLabel: "الإيميل",
  passwordLabel: "كلمة السر",
  passwordHint: "8 حروف على الأقل",
  passwordLeft: (n: number) => `فاضل ${n}`,
  passwordOk: "كويسة",
  passwordStrong: "قوية",
  showPassword: "اظهر كلمة السر",
  hidePassword: "اخفي كلمة السر",
  errors: {
    name: "اكتب اسمك (حرفين على الأقل).",
    email: "الإيميل ده ناقصه حاجة. راجع الـ @ والنقطة.",
    password: "كلمة السر لازم تكون 8 حروف على الأقل.",
    failed: "مقدرناش نعمل الحساب. جرّب تاني، ولو اتكررت كلّمنا واتساب.",
    network: "حصلت مشكلة في الاتصال. جرّب تاني.",
  },
  haveAccount: "عندك حساب؟",
  signinLink: "سجّل دخول",
  /** Trust strip (exact MESSAGING facts). The preview half is gated by caps.trial in trustPoints(). */
  trust: {
    plan: "خطتك ببلاش",
    planTrial: "خطتك ومعاينتك ببلاش",
    pay: "مش بيتخصم من رصيدك غير العملاء اللي يوصلوك",
    source: "مع كل عميل مصدره وتاريخ جلبه",
  },
  signin: {
    title: "أهلًا بيك تاني",
    lead: "سجّل دخولك وكمّل من مكان ما وقفت.",
    google: "ادخل بحساب جوجل",
    googleLoading: "بنحوّلك لجوجل…",
    submit: "دخول",
    loading: "بندخّلك…",
    trouble: "مشكلة في الدخول؟",
    error: "الإيميل أو كلمة السر مش مظبوطين. جرّب تاني، أو دوس «مشكلة في الدخول؟».",
    noAccount: "معندكش حساب؟",
    signupLink: "اعمل حساب ببلاش",
  },
  footer: { home: "الموقع الرئيسي", terms: "الشروط", privacy: "الخصوصية", help: "المساعدة" },
  /** Phase 1: optional WhatsApp field (used only for payment reminders and "campaign ready"). */
  whatsappLabel: "رقم الواتساب",
  whatsappOptional: "(اختياري) — لتنبيهات الدفع والحملة بس",
  whatsappHint: "ممكن نكلمك عليه بخصوص تحويلك أو جاهزية حملتك. مش هنستخدمه في أي حاجة تانية.",
  whatsappOptInLabel: "موافق تبعتولي على واتساب بخصوص الدفع وجاهزية حملتي بس",
  whatsappInvalid: "اكتب رقم موبايل مصري صحيح، زي 01012345678.",
  whatsappRequired: "اكتب رقم الواتساب الأول، أو شيل علامة الموافقة.",
} as const
