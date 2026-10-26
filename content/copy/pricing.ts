import { POLICY } from "./glossary"

/**
 * Pricing copy (spec §10). Prices, quantities and perks are ALWAYS read from
 * CreditPackage at runtime — this file only holds the wording.
 * No "most popular" / "90% of customers" badge: we have no data to back it.
 * The featured plan says what it is — the one WE recommend.
 */
export const PRICING = {
  headline: "باقات واضحة على قد طموحك.",
  lead: "اختار عدد الشركات اللي محتاجه. كل باقة فيها بيانات التواصل المتاحة وتحليل ورسالة بداية لكل شركة — بتدفعها مرة واحدة، والرصيد مش بينتهي.",
  /** When no enabled package includes AI allowances (data-only catalog). */
  leadData: "اختار عدد الشركات اللي محتاجه. كل باقة فيها بيانات التواصل المتاحة لكل شركة — بتدفعها مرة واحدة، والرصيد مش بينتهي.",
  /** «كل الباقات تشمل» strip above the cards. */
  included: {
    title: "كل الباقات تشمل",
    items: [
      { key: "target", title: "اختيار دقيق للمنطقة والمجال", body: "نوع الشركات والمحافظة والمدينة اللي عايزها بالظبط." },
      { key: "dashboard", title: "لوحة تحكم لإدارة العملاء", body: "تابع كل شركة: اتواصلت، مهتم، مش مهتم — واحفظها في قوايم." },
      { key: "contacts", title: "بيانات التواصل لكل شركة", body: "تليفون وواتساب وإيميل — المتاح منها فعلًا، من غير تخمين." },
    ],
  },
  /** Card lines, built from each plan's perks (components/public/pricing/plan-features.ts). */
  plan: {
    leads: (n: string) => `${n} شركة ببيانات التواصل المتاحة`,
    leadsOffer: (n: string, was: string) => `${n} شركة بدل ${was}`,
    offerBadge: "عرض الإطلاق",
    offerUntil: (d: string) => `العرض لحد ${d}`,
    basics: ["الاسم، العنوان الدقيق، ورابط خرائط Google", "ملف Excel / CSV جاهز للشغل على طول", "لوحة تحكم جوميكسو لإدارة وتنظيم العملاء"],
    exportBasic: "ملف Excel / CSV جاهز للشغل على طول",
    everything: (name: string) => `كل مميزات ${name}`,
    libraryBasic: { title: "وصول لمكتبة جوميكسو الحية", body: "مكتبة شركات بتكبر مع كل حملة، تدوّر وتفلتر فيها في أي وقت عشان تلاقي فرص جديدة غير قايمتك." },
    libraryFull: { title: "وصول كامل ومفتوح لمكتبة جوميكسو", body: "بحث من غير حد، فلترة متقدمة (المدينة، التقييم، تليفون، موقع، إيميل)، وتفاصيل أكتر لكل شركة." },
    librarySize: (n: string) => `فيها دلوقتي ${n} شركة`,
    replacement: "استبدال مجاني لأي رقم مش شغال",
    priority: "دعم فني بأولوية",
    perLead: (price: string) => `سعر الشركة ≈ ${price} جنيه`,
    featuredBadge: "الباقة اللي بننصح بيها",
    /** Plan-specific extra lines by package key (true for that plan's size). */
    extras: {
      "scale-2000": ["رصيد يكفي تستهدف منطقتين ومجالين مختلفين"],
    } as Record<string, string[]>,
  },
  compare: {
    title: "قارن الباقات",
    lead: "كل اللي في كل باقة، في مكان واحد.",
    rows: {
      leads: "عدد الشركات",
      perLead: "سعر الشركة",
      ai: "تحليل + رسالة بداية",
      research: "بحث متعمق في مواقع الشركات",
      basics: "الاسم والعنوان ورابط خرائط Google",
      export: "تصدير Excel / CSV",
      dashboard: "لوحة تحكم لإدارة العملاء",
      library: "مكتبة جوميكسو",
      advanced: "فلترة متقدمة وتفاصيل أكتر في المكتبة",
      replacement: "استبدال مجاني للأرقام اللي مش شغالة",
      priority: "دعم فني بأولوية",
    },
    library: { NONE: "—", BASIC: "وصول أساسي", FULL: "وصول كامل" } as Record<string, string>,
  },
  /** Extra pricing FAQ that only shows when some plan has the perk. */
  planFaq: {
    library: {
      id: "library",
      q: "إيه هي مكتبة جوميكسو؟",
      a: "مكتبة شركات بتتجمع من الحملات على جوميكسو. مع باقة النمو تدوّر فيها بالاسم والنوع والمحافظة، ومع باقة التوسع بتاخد كل الفلاتر والتفاصيل. أي شركة تاخدها من المكتبة بتتضاف لحسابك ببيانات التواصل المتاحة وبتتحسب من رصيدك زي الحملة بالظبط.",
    },
    replacement: {
      id: "replacement",
      q: "إزاي الاستبدال المجاني للأرقام بيشتغل؟",
      a: "لو رقم شركة اتسلمتلك طلع مش شغال، ابعتلنا من صفحة التواصل (موضوع «استبدال رقم مش شغال») اسم الحملة والشركة. بنراجعه، ولو طلع فعلًا مش شغال بنرجّعلك شركة في رصيدك تاخد بيها شركة تانية.",
    },
  },
  units: {
    leads: (n: string) => `${n} شركة بالبيانات المتاحة`,
    ai: (n: string) => `${n} فكرة بيع + رسالة بداية`,
    research: (n: string) => `${n} بحث متعمق في مواقع الشركات`,
    export: "تصدير Excel و CSV بالعربي",
    returns: "اللي ماتستخدمش من الحجز بيرجعلك",
  },
  /** What each unit means (pricing page «إيه اللي بتشتريه»). */
  unitsExplained: [
    { key: "leads", title: "رصيد الشركات", body: "كل شركة مؤهلة بتتسلملك ببيانات التواصل المتاحة بتاخد من الرصيد. المكرر والناقص مش بيتحسب." },
    { key: "ai", title: "رصيد التحليلات", body: "لكل شركة: ليه ممكن تناسبك، فكرة بيع، ورسالة بداية واتساب أو إيميل تعدّلها وتبعتها بنفسك." },
    { key: "research", title: "بحث متعمق", body: "بنقرا الموقع الرسمي للشركة عشان التحليل يبقى مبني على معلومات ملحوظة، مش استنتاج عام بس." },
    { key: "export", title: "تصدير", body: "نزّل الشركات وبياناتها والرسايل Excel أو CSV بالعربي، أو احفظها في قوايم جوه حسابك." },
  ],
  /** Goal framing by package key; unknown keys fall back by size. */
  goals: {
    "basic-500": "الانطلاقة المثالية لتجربة جوميكسو.",
    "growth-1000": "الباقة اللي بننصح بيها لأفضل عائد من حملتك.",
    "scale-2000": "معمولة للشركات وفرق المبيعات اللي عايزة تتوسع بسرعة.",
  } as Record<string, string>,
  fallbackGoal: (companies: number) =>
    companies <= 60 ? "مناسبة تبدأ بيها وتجرب." : companies <= 200 ? "مناسبة لحملة متوسطة على قطاع واحد." : "مناسبة لأكتر من حملة أو قطاع.",
  recommended: {
    badge: "مناسبة لحملتك",
    reason: (count: number, withAi: boolean) =>
      withAi ? `أرخص باقة بتغطي حملتك (${count} شركة) مع تحليل ورسالة لكل شركة.` : `أرخص باقة بتغطي حملتك (${count} شركة).`,
    shortfallReason: "أرخص باقة بتغطي الناقص من رصيدك للحملة دي.",
    none: "مفيش باقة واحدة بتغطي الحملة دي كلها — تقدر تقلّل العدد أو تختار أكبر باقة.",
    forCampaign: (target: string, area: string, count: number) => `حملتك: ${target} في ${area} — ${count} شركة`,
  },
  /** Factual highlight when no campaign is known: computed from live prices, never "most popular". */
  value: {
    badge: (pct: string, base: string) => `سعر الشركة أقل بـ ${pct}٪ من ${base}`,
  },
  total: "الإجمالي",
  oneTime: "دفعة واحدة · من غير اشتراك",
  policies: [POLICY.oneTime, POLICY.noExpiry, POLICY.chargeOnDelivery, POLICY.manualPayment],
  cta: "اختار الباقة دي",
  ctaVisitor: "جهّز حملتك الأول",
  ctaVisitorHint: "حدد بتبيع إيه ولمين وفين، وهنقولك أنهي باقة بتغطي حملتك.",
  explainCredits: {
    title: "إزاي الرصيد بيتحسب؟",
    body: [POLICY.reserveAndRelease, POLICY.chargeOnDelivery, POLICY.aiFailure],
  },
  page: {
    title: "الأسعار والباقات",
    description: "باقات جوميكسو: رصيد شركات وتحليلات ورسايل بداية، بتدفعها مرة واحدة بفودافون كاش. الرصيد مش بينتهي، وبتدفع بس على اللي اتسلملك.",
    unitsTitle: "إيه اللي بتشتريه بالظبط؟",
    rulesTitle: "الرصيد بيتحسب إزاي",
    rulesLead: "قبل أي حملة بتشوف أقصى رصيد ممكن يتحجز. بعد الحملة بيتخصم اللي اتسلم بس، والباقي بيرجع.",
    payTitle: "الدفع بفودافون كاش، بمراجعة يدوية",
    payLead: "أربع خطوات من اختيار الباقة لحد ما تبدأ حملتك.",
    paySteps: [
      { title: "اختار الباقة", body: "من حسابك — بيتعملك طلب برقم مرجعي ومبلغ محدد." },
      { title: "حوّل المبلغ", body: "حوّل المبلغ بالظبط على رقم فودافون كاش اللي في الطلب." },
      { title: "ارفع إثبات التحويل", body: "سكرين شوت للتحويل، ورقم العملية لو موجود." },
      { title: "مراجعة وتفعيل", body: "فريقنا بيتأكد إن التحويل وصل فعلًا، وبعد الموافقة الباقة بتظهر في حسابك وترجع لحملتك." },
    ],
    verificationTitle: "ليه المراجعة يدوية؟",
    verificationBody:
      "صورة التحويل لوحدها مش كفاية — بنتأكد من وصول المبلغ في المحفظة قبل ما نفعّل الباقة، عشان محدش يقدر يستخدم إثبات مش حقيقي. المراجعة مش فورية ومش بنقدر نحدد ميعاد بالظبط، وحالة طلبك بتظهرلك في حسابك أول بأول، وبنبلغك أول ما تتفعل.",
    priceNote: "السعر اللي بيتسجّل في طلبك وقت إنشائه هو اللي بتدفعه — مفيش رسوم إضافية.",
    finalTitle: "مش عارف أنهي باقة تناسبك؟",
    finalBody: "جهّز حملتك في دقيقة — قولنا بتبيع إيه ولمين وفين، وهنقولك أنهي باقة بتغطيها.",
    finalCta: "جهّز حملتك",
    trialRule: (n: number) => `معاينة مجانية بنتايج حقيقية (لحد ${n} شركة) ببيانات تواصل مخفية جزئيًا`,
    rules: {
      delivered: "شركة فريدة ومؤهلة اتسلمتلك",
      duplicate: "شركة مكررة",
      incomplete: "شركة ناقصة أو مش مطابقة لشروطك (زي «لازم تليفون»)",
      released: "رصيد اتحجز وماتستخدمش",
      free: "مجانًا",
      notCharged: "مش بيتحسب",
      returns: "بيرجعلك",
      perCompany: (n: number) => (n === 1 ? "1 كريدت" : `${n} كريدت`),
    },
  },
} as const
