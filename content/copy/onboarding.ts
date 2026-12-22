/**
 * Guided campaign onboarding (spec §8) — one question per screen, before
 * registration. Seller chips come from INDUSTRIES; the custom field is always
 * available.
 */
export const ONBOARDING = {
  progressLabel: (step: number, total: number) => `خطوة ${step} من ${total}`,
  back: "رجوع",
  next: "كمّل للخطوة اللي بعدها",
  saved: "بنحفظ إجاباتك أول بأول",

  steps: {
    seller: {
      eyebrow: "خلينا نعرف نشاطك الأول",
      question: "إنت بتبيع إيه؟",
      hint: "اختار الأقرب ليك أو اكتب نشاطك.",
      customLabel: "نشاط تاني",
      customPlaceholder: "مثلًا: شركة صيانة تكييفات",
    },
    offer: {
      eyebrow: "عشان نجهّز فكرة البيع",
      question: "إيه أهم خدمة عايز تجيبلها عملاء دلوقتي؟",
      hint: "اكتبها بالظبط — «تركيب كاميرات للمخازن» أحسن من «أنظمة أمان».",
      placeholder: "اكتب الخدمة أو المنتج",
    },
    target: {
      eyebrow: "مين عميلك",
      question: "مين العملاء اللي تحب تشتغل معاهم؟",
      hint: "اختار نوع واحد للحملة دي — تقدر تعمل حملات تانية بعدين.",
      typeLabel: "أنواع النشاط (تقدر تختار أكتر من نوع)",
      suggestedHint: "اقترحنالك نوع مناسب لشغلك في أول القايمة.",
      keywordsLabel: "كلمات البحث عن العملاء",
      keywordsHint: "خليط من أقوى كلمات كل نوع اخترته. بندوّر بالكلمات دي بالترتيب: بنبدأ بالأولى، ولو النتايج مكفتش بنكمّل باللي بعدها. شيل اللي مش مناسب وضيف اللي الناس بتدوّر بيه.",
      keywordsEmpty: "اختار نوع النشاط وهنقترح عليك كلمات بحث تلقائيًا — وتقدر تضيف وتشيل براحتك.",
      keywordsPlaceholder: "اكتب كلمة واضغط Enter — مثلًا: محلات إلكترونيات",
    },
    area: {
      eyebrow: "فين",
      question: "تحب تستهدف أنهي منطقة؟",
      hint: "المحافظة كفاية — والمدينة لو عايز نتايج أدق.",
      governorate: "المحافظة",
      city: "المدينة (اختياري)",
      anyCity: "كل المحافظة",
    },
    summary: {
      eyebrow: "جاهزين",
      question: "تمام، دي الحملة اللي هنجهزهالك.",
      /** e.g. «هنساعدك تبحث عن مطاعم في الجيزة، ونجهزلك…» */
      sentence: (target: string, area: string, offer: string) =>
        `هنساعدك تبحث عن ${target} في ${area}، ونجهزلك بيانات التواصل المتاحة واقتراحات تبدأ بيها الكلام عن ${offer}.`,
      cta: "شوف شكل النتايج",
      edit: "عدّل",
      businessNameLabel: "اسم شركتك",
      businessNameHint: "بيظهر في رسايل البداية اللي بنجهزهالك — تقدر تغيّره بعدين.",
      businessNamePlaceholder: "مثلًا: عين أمان",
    },
  },
  title: "جهّز أول حملة",
  exit: "رجوع للرئيسية",
  individualsLink: "بدوّر على فرص لمهارتي (مش عملاء لشركة)",
  offerSuggestion: "استخدم مثال:",
  suggestedTarget: "مقترح لنشاطك",
  continue: {
    title: "بننقل خطتك لحسابك…",
    body: "ثواني ونكمّل من مكان ما وقفت. مش هتعيد أي إجابة.",
    steps: ["خطتك", "حسابك", "رصيدك"],
    stepMeta: { plan: "اتحفظت", account: "بنجهّزه", pay: "الخطوة الجاية" },
    noticeTitle: "مقدرناش نبدأ المعاينة المجانية",
    noticeCta: "كمّل حملتك",
    noticePricing: "شوف الباقات",
    consentTitle: "خطوة أخيرة قبل ما نكمّل",
    consentBody: "علشان نجهّز حملتك في حسابك، محتاجين موافقتك على الشروط وسياسة الخصوصية.",
    consentLabel: "موافق على الشروط وسياسة الخصوصية والاستخدام المقبول",
    consentCta: "وافق وكمّل",
    noDraftTitle: "مش لاقيين خطة محفوظة",
    noDraftBody: "ممكن تكون جهّزتها على جهاز أو متصفح تاني. جهّزها تاني في دقيقة.",
    noDraftCta: "جهّز خطتك ببلاش",
    dashboard: "لوحة التحكم",
    retry: "جرّب تاني",
  },
} as const
