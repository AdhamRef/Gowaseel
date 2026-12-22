import { POLICY } from "./glossary"

/**
 * Pricing copy (spec §10; rewrites from .audit/reports/copy.md §6). Prices and
 * quantities are ALWAYS read from content/plans.ts at runtime — this file only
 * holds the framing. No "most popular" badge: we have no data to back it.
 * The headline leads with the outcome and the safety, then the price.
 */
export const PRICING = {
  headline: "ادفع مرة واحدة. من غير اشتراك.",
  lead: "اختار عدد العملاء اللي محتاجه. مش بيتخصم من رصيدك غير اللي يوصلك، واللي يفضل بيستناك.",
  /** When no enabled package includes AI allowances (data-only catalog). */
  leadData: "كل باقة فيها رصيد عملاء بالبيانات المتاحة. بتدفعها مرة واحدة، والرصيد مش بينتهي.",
  units: {
    leads: (n: string) => `${n} عميل بالبيانات المتاحة`,
    ai: (n: string) => `${n} رسالة أولى جاهزة`,
    research: (n: string) => `قراية موقع العميل لـ${n} عميل`,
    export: "تصدير Excel و CSV بالعربي",
    returns: "اللي ماتستخدمش من الحجز بيرجعلك",
  },
  /** What each unit means (pricing page «إيه اللي بيوصلك»). */
  unitsExplained: [
    { key: "leads", title: "رصيد العملاء", body: "كل عميل بيوصلك ببيانات التواصل المتاحة بياخد واحد من الرصيد. المكرر، واللي مالوش بيانات تواصل أو ناقصه التليفون أو الموقع اللي طلبته، مش بيتحسب." },
    { key: "ai", title: "رسالة أولى + سبب الاختيار", body: "لكل عميل: ليه ممكن يناسبك، ورسالة أولى واتساب أو إيميل تعدّلها وتبعتها بنفسك." },
    { key: "research", title: "قراية موقع العميل", body: "بنقرا الموقع الرسمي للعميل عشان الرسالة تبقى مبنية على معلومة ملحوظة، مش استنتاج عام بس." },
    { key: "export", title: "تصدير", body: "نزّل العملاء وبياناتهم والرسايل Excel أو CSV بالعربي، أو احفظهم في قوايم جوه حسابك." },
  ],
  /** Who each plan is for, by package key (content/plans.ts keys); unknown keys fall back by size. */
  goals: {
    basic: "لو عايز تجرّب على نوع عملاء ومنطقة واحدة.",
    growth: "لو عارف عميلك وعايز تشتغل عليه شهر كامل.",
    scale: "لو عندك أكتر من مجال أو محافظة.",
  } as Record<string, string>,
  fallbackGoal: (companies: number) =>
    companies <= 300 ? "لو عايز تجرّب على نوع عملاء ومنطقة واحدة." : companies <= 1000 ? "لو عارف عميلك وعايز تشتغل عليه شهر كامل." : "لو عندك أكتر من مجال أو محافظة.",
  recommended: {
    badge: "مناسبة لحملتك",
    reason: (count: number, withAi: boolean) =>
      withAi ? `أرخص باقة بتغطي حملتك (${count} عميل) مع رسالة أولى لكل عميل.` : `أرخص باقة بتغطي حملتك (${count} عميل).`,
    shortfallReason: "أرخص باقة بتغطي الناقص من رصيدك للحملة دي.",
    none: "مفيش باقة واحدة بتغطي الحملة دي كلها — تقدر تقلّل العدد أو تختار أكبر باقة.",
    forCampaign: (target: string, area: string, count: number) => `حملتك: ${target} في ${area} — ${count} عميل`,
  },
  /** Factual highlight when no campaign is known: computed from live prices, never "most popular". */
  value: {
    badge: (pct: string, base: string) => `سعر العميل أقل بـ ${pct}% من ${base}`,
  },
  total: "الإجمالي",
  oneTime: "دفعة واحدة · من غير اشتراك",
  policies: [POLICY.oneTime, POLICY.noExpiry, POLICY.chargeOnDelivery, POLICY.manualPayment],
  cta: "اختار الباقة دي",
  ctaVisitor: "جهّز خطتك ببلاش",
  ctaVisitorHint: "قولنا بتبيع لمين وفين، وهنقولك أنهي باقة بتغطي حملتك.",
  explainCredits: {
    title: "إزاي الرصيد بيتحسب؟",
    body: [POLICY.reserveAndRelease, POLICY.chargeOnDelivery, POLICY.aiFailure],
  },
  /** Receipt rows on every plan card (components/public/pricing/pricing-table.tsx). */
  receipt: {
    title: (plan: string) => `إيصال · ${plan}`,
    clients: "عدد العملاء",
    unit: "سعر العميل",
    unitValue: (n: string) => `${n} جنيه`,
    validity: "الصلاحية",
    validityValue: "مفتوحة",
    subscription: "الاشتراك",
    subscriptionValue: "مفيش",
    total: "الإجمالي",
    currency: "جنيه",
    once: "مرة واحدة",
  },
  /** Payment strip under the cards. */
  strip: {
    label: "طرق الدفع",
    reference: "رقم طلب لكل تحويل",
    review: "كل تحويل بيتراجع يدويًا قبل التفعيل",
    sealTop: "استرجاع",
    sealDays: (n: string) => `${n} يوم`,
    refund: (n: string) => `تقدر تسترد تمن الرصيد اللي ما استخدمتوش خلال أول ${n} يوم`,
    refundLink: "سياسة الاسترجاع",
  },
  /** Comparison table on /pricing. */
  compare: {
    title: "قارن الباقات",
    caption: "مقارنة الباقات",
    feature: "اللي في الباقة",
    rows: {
      clients: "رصيد العملاء",
      price: "السعر (مرة واحدة)",
      unit: "سعر العميل تقريبًا",
      contacts: "بيانات التواصل المتاحة + المصدر والتاريخ",
      dashboard: "لوحة تتابع فيها كل عميل بحالته",
      export: "تصدير Excel ومعاه رابط الخريطة",
      ai: "رسالة أولى لكل عميل",
      research: "قراية موقع العميل",
      replacement: "استبدال الرقم اللي مش شغال",
      priority: "دعم بأولوية",
      expiry: "الرصيد مالوش تاريخ انتهاء",
    },
    yes: "موجود",
    no: "مش موجود",
  },
  page: {
    title: "الأسعار والباقات",
    eyebrow: "الأسعار",
    description: "باقات جوميكسو: رصيد عملاء ببيانات التواصل المتاحة، بتدفعه مرة واحدة بفودافون كاش. الرصيد مالوش تاريخ انتهاء، ومش بيتخصم من رصيدك غير اللي يوصلك.",
    unitsTitle: "إيه اللي بيوصلك بالظبط؟",
    rulesTitle: "الرصيد بيتحسب إزاي",
    /** The three outcomes, one card each. */
    ruleGroups: { charge: "بيتحسب", free: "مش بيتحسب", back: "بيرجعلك" },
    rulesMore: "التفاصيل الكاملة لحساب الرصيد",
    rulesLead: "كل عميل ببيانات التواصل المتاحة عنه. ولو عايز اللي ليهم تليفون بس، اختار «لازم تليفون» في حملتك.",
    payTitle: "الدفع في أربع خطوات",
    payLead: "الدفع بفودافون كاش، وكل تحويل بيراجعه شخص حقيقي.",
    paySteps: [
      { title: "اختار العدد", body: "من حسابك، بعد ما تشوف خطتك ببلاش. وبيتعملك طلب برقم ومبلغ محدد." },
      { title: "حوّل المبلغ", body: "بالظبط على رقم فودافون كاش اللي في الطلب." },
      { title: "ارفع صورة التحويل", body: "سكرين شوت، ورقم العملية لو موجود." },
      { title: "رصيدك بيتفعّل", body: "بنتأكد إن التحويل وصل ورصيدك بيتضاف. ولو عندك خطة محفوظة، حملتك بتبدأ." },
    ],
    /** Words inside the four payment pictures. */
    payMock: { amount: "المبلغ", order: "رقم الطلب", owner: "اسم صاحب المحفظة", shown: "ظاهر قبل ما تأكد", image: "صورة التحويل", uploaded: "اترفعت", active: "رصيدك اتفعّل", start: "جاهز لحملتك" },
    verificationTitle: "ليه المراجعة يدوية؟",
    verificationBody:
      "بنتأكد إن المبلغ وصل المحفظة فعلًا قبل ما نفعّل الباقة، عشان محدش يستخدم صورة تحويل مزوّرة باسمك. المراجعة بتتم في مواعيد العمل، وحالة طلبك بتظهرلك في حسابك أول بأول، ولو اتأخرت كلّمنا واتساب برقم الطلب.",
    priceNote: "السعر ده ثابت في طلبك، ومفيش أي رسوم زيادة.",
    compareOpen: "شوف المقارنة الكاملة",
    checkoutOff: "الدفع واقف مؤقتًا. تقدر تجهّز خطتك ببلاش دلوقتي، ولو محتاج رصيد كلّمنا واتساب.",
    faqTitle: "أسئلة عن الأسعار والدفع",
    finalTitle: "مش عارف تختار؟ جهّز خطتك ببلاش.",
    finalBody: "قولنا بتبيع لمين وفين في شاشتين، من غير تسجيل ولا دفع. وبعدها قرّر محتاج كام عميل.",
    finalCta: "جهّز خطتك ببلاش",
    trialRule: (n: number) => `معاينة ببلاش بنتايج حقيقية (لحد ${n} عميل) ببيانات تواصل مخفية جزئيًا`,
    rules: {
      delivered: "عميل وصلك",
      duplicate: "عميل مكرر",
      incomplete: "عميل من غير بيانات تواصل، أو ناقصه التليفون أو الموقع اللي طلبته",
      released: "رصيد اتحجز وماتستخدمش",
      replacement: (plans: string) => `رقم طلع مش شغال (${plans})`,
      free: "مجانًا",
      notCharged: "مش بيتحسب",
      returns: "بيرجعلك",
      perCompany: (n: number) => (n === 1 ? "عميل من رصيدك" : `${n} عميل من رصيدك`),
    },
  },
} as const
