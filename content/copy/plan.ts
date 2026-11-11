/**
 * Audience plan copy (AI-assisted onboarding). Customer-facing only: no
 * provider names, no counts we haven't measured, no promises of intent.
 * The deterministic fallback presentation (server/plans/presentation.ts)
 * is built entirely from these strings.
 */
export const PLAN = {
  flow: {
    progress: (step: number, total: number) => `خطوة ${step} من ${total}`,
    next: "الخطوة اللي بعدها",
    back: "رجوع",
    saved: "إجاباتك بتتحفظ تلقائيًا على الجهاز ده.",
    business: {
      eyebrow: "عن شغلك",
      title: "خلّينا نفهم شغلك الأول",
      industryQ: "مجال شغلك إيه؟",
      industries: ["وكالة تسويق", "شركة برمجيات", "تطوير مواقع", "استوديو تصميم", "استشارات أعمال"],
      otherIndustry: "حاجة تانية",
      otherIndustryPlaceholder: "اكتب مجالك (مثلًا: تصوير منتجات)",
      offerQ: "بتقدم إيه لعملائك؟",
      offerPlaceholder: "مثلًا: بنقدم إدارة سوشيال ميديا وإعلانات ممولة للمطاعم والعيادات.",
      offerHint: "جملة أو اتنين كفاية.",
      audienceQ: "مين الشركات اللي نفسك تشتغل معاها؟",
      audienceHint: "اختار نوع أو أكتر، أو اكتب وصف الشركات اللي في دماغك.",
      quickTypes: ["restaurants", "cafes", "dental-clinics", "real-estate", "gyms", "clothing-stores"],
    },
    area: {
      eyebrow: "المنطقة والأولوية",
      title: "عايز توصل لعملاء فين؟",
      governorate: "المحافظة",
      city: "المدينة (اختياري)",
      anyCity: "كل المدن",
      objectiveQ: "إيه أولويتك في اختيار العملاء المحتملين؟",
      cta: "جهّز خطتي",
    },
  },
  loading: {
    title: "بنجهز خطتك",
    stages: ["بنحلل طبيعة خدمتك...", "بنحدد القطاعات المناسبة...", "بنجهز معايير الاستهداف...", "بنرتب خطتك المخصصة..."],
    note: "بنحدد مين المناسب ليك — الشركات نفسها بتتجمع لما تبدأ الحملة.",
    failed: "مقدرناش نجهز الخطة دلوقتي.",
    retry: "جرّب تاني",
  },
  reveal: {
    eyebrow: "خطتك المخصصة",
    typesTitle: "أنواع الشركات المستهدفة",
    customTypes: "الشركات اللي وصفتها بنفسك",
    areaTitle: "النطاق",
    whyTitle: "ليه الاستهداف ده؟",
    criteriaTitle: "معايير الاختيار",
    openerTitle: "رسالة بداية مقترحة",
    openerHint: "عدّلها براحتك وابعتها بنفسك — إحنا مش بنبعت رسايل نيابة عنك.",
    copy: "انسخ الرسالة",
    copied: "اتنسخت",
    edit: "عدّل إجاباتك",
    regenerate: "جهّز الخطة من جديد",
    regenerateHint: "بنجهزها تاني بنفس إجاباتك.",
    toPricing: "شوف الباقات",
    freePreview: "شوف عينة مجانية الأول",
    honesty: "الخطة بتحدد مين هندوّر عليه. العدد المتاح بيبان وقت تنفيذ الحملة، وبتدفع بس على الشركات اللي بتتسلّملك فعلًا.",
    pricingTitle: "خطتك جاهزة. اختار حجم الحملة اللي يناسبك.",
    savedNote: "الخطة محفوظة — ترجعلها في أي وقت من «خططي».",
    paidNote: "الخطة دي اتدفعت والحملة بتتجهز في حسابك.",
    pendingNote: "طلب الدفع بتاع الخطة دي مستني التأكيد. أول ما يتأكد الحملة بتبدأ لوحدها.",
    needsLaunch: "الدفع اتأكد، بس الحملة مابدأتش لوحدها. رصيدك محفوظ.",
    openCampaign: "افتح الحملة",
    startCampaign: "ابدأ الحملة",
    notFound: "الخطة دي مش موجودة أو مش بتاعتك.",
  },
  list: {
    title: "خططي",
    description: "خطط الاستهداف اللي جهزتها. افتح أي خطة وكمّل منها — من غير ما تعيد الإجابات.",
    empty: "لسه معملتش خطة",
    emptyHint: "قولنا بتقدم إيه ولمين، وهنجهزلك خطة استهداف.",
    create: "خطة جديدة",
    status: { DRAFT: "مسودة", CONFIGURING: "بتتجهز", READY: "جاهزة", PAYMENT_PENDING: "في انتظار الدفع", PAID: "اتدفعت", GENERATING: "الحملة شغالة", COMPLETED: "الحملة خلصت", FAILED: "محتاجة تتجهز تاني", CANCELED: "ملغية" },
    open: "افتح الخطة",
  },
  objectives: {
    best_fit: { label: "اختار لي الأنسب لنشاطي", hint: "توازن بين المطابقة لنشاطك وإمكانية التواصل." },
    digital_growth: { label: "شركات عندها فرص لتحسين ظهورها الرقمي", hint: "بنقدّم الشركات اللي مفيش ليها موقع إلكتروني مسجّل." },
    established: { label: "شركات ليها حضور وتقييمات قوية", hint: "بنقدّم الشركات الأعلى تقييمًا من غير ما نستبعد الباقي." },
    broad_reach: { label: "أكبر نطاق مناسب من الشركات المحتملة", hint: "أقل شروط ممكنة عشان توصل لأكبر عدد مناسب." },
  },
  /** The three customer-facing criteria shown on the plan (built from the compiled filters). */
  criteria: {
    requirePhone: "كل شركة فيها رقم تليفون مسجّل",
    operationalOnly: "بنستبعد الأنشطة اللي حالتها مقفولة",
    preferNoWebsite: "أولوية للشركات اللي مفيش ليها موقع إلكتروني مسجّل",
    preferWebsite: "أولوية للشركات اللي ليها موقع إلكتروني",
    preferRated: "أولوية للشركات الأعلى تقييمًا",
    preferVerified: "أولوية للشركات اللي صفحتها موثّقة من أصحابها",
    sameArea: (area: string) => `كل الشركات في نطاق ${area}`,
    matchedTypes: "الشركات مطابقة لأنواع النشاط اللي اخترتها",
  },
  /** One optional follow-up, only when the answer changes the targeting (applied without another AI call). */
  clarify: {
    website: { question: "تحب نقدّم الشركات اللي مفيش ليها موقع إلكتروني مسجّل؟", yes: "أيوه، قدّمهم الأول", no: "لأ، مش فارقة" },
    coverage: { question: "تفضّل شركات ليها تقييمات قوية ولا أكبر نطاق ممكن؟", established: "تقييمات قوية الأول", broad: "أكبر نطاق" },
  },
  fallback: {
    headline: (area: string) => `جهزنالك جمهور مناسب لخدمتك في ${area}`,
    summary: (types: string, area: string) =>
      `بناءً على خدمتك، جهزنا استهداف بيركز على ${types} في ${area}، مع أولوية للشركات اللي بتنطبق عليها معايير التواصل والجودة المختارة.`,
    summaryNoTypes: (area: string) => `بناءً على خدمتك، جهزنا استهداف بيركز على الأنشطة المناسبة ليك في ${area}، حسب معايير التواصل والجودة المختارة.`,
    reasons: {
      types: "أنواع النشاط دي مرتبطة بالخدمة اللي بتقدمها.",
      area: (area: string) => `اخترنا ${area} زي ما حددت، من غير ما نوسّع النطاق.`,
      criteria: "معايير الاختيار بتقلل النتايج اللي مالهاش علاقة بنشاطك.",
    },
    opener: (offer: string) => `أهلًا، إحنا بنقدم ${offer}. حابين نعرف لو ده ممكن يفيدكم، ولو مناسب نحدد مكالمة قصيرة نتكلم فيها.`,
  },
} as const
