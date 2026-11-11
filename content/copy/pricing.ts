import { POLICY } from "./glossary"

/**
 * Pricing copy (spec §10). Prices and quantities are ALWAYS read from
 * CreditPackage at runtime — this file only holds the goal-based framing.
 * No "most popular" badge: we have no data to back it. A package is
 * highlighted only when it covers the visitor's own campaign.
 */
export const PRICING = {
  headline: "أسعار واضحة لمنصة متكاملة لاكتشاف العملاء.",
  lead: "قائمة شركات جاهزة للانطلاق + مكتبة حية بتكبر معاك. بتدفع مرة واحدة، من غير اشتراك، والرصيد مش بينتهي.",
  /** When no enabled package includes AI allowances (data-only catalog). */
  leadData: "كل باقة فيها رصيد شركات بالبيانات المتاحة. بتدفعها مرة واحدة، والرصيد مش بينتهي.",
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
    starter: "مناسبة لو عايز تبدأ تستهدف مجموعة صغيرة من الشركات وتجرب طريقة التواصل.",
    growth: "مناسبة لو عندك نوع عملاء واضح وعايز حملة أكبر مع بحث متعمق في بعض الشركات.",
    pro: "مناسبة لو عندك أكتر من قطاع أو منطقة مستهدفة وعايز تجهّز حملات أكبر.",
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
    badge: (pct: string, base: string) => `سعر الشركة أقل بـ ${pct}% من ${base}`,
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
