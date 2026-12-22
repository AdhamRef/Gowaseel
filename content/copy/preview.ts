import { POLICY } from "./glossary"

/** Campaign preview (spec §9) — the critical moment before signup/purchase. */
export const PREVIEW = {
  headline: "كده حملتك هتبقى شكلها.",
  exampleBadge: "مثال توضيحي — مش نتايج حقيقية",
  exampleNote: "الشركة والبيانات هنا أمثلة للشرح. النتايج الحقيقية بتطلع لما تبدأ الحملة، وعددها بيعتمد على المتاح في المنطقة.",
  summaryTitle: "ملخص حملتك",
  sections: {
    company: "بيانات الشركة",
    relevance: "ليه الشركة دي؟",
    opportunity: "فكرة البيع",
    opener: "رسالة البداية",
    evidence: "الأدلة",
  },
  evidenceObserved: "نوع النشاط والمنطقة (معلومة ملحوظة)",
  evidenceInferred: "طبيعة النشاط ده بشكل عام (استنتاج)",
  compare: {
    title: "الفرق بين «بيانات فقط» و«AI Prospecting»",
    basic: { title: "بيانات فقط", items: ["اسم الشركة ونوع نشاطها", "بيانات التواصل المتاحة", "العنوان والمصدر"] },
    ai: { title: "AI Prospecting", items: ["كل اللي في «بيانات فقط»", "ليه الشركة دي ممكن تناسبك", "فكرة بيع مقترحة", "رسالة بداية تعدّلها"] },
  },
  sizeTitle: "عايز حملة بكام شركة؟",
  sizeHint: "تقدر تغيّر العدد بعدين — مش بيتخصم من رصيدك غير اللي يتسلّم.",
  packageFit: (name: string, count: number) => `${/^(ال)?باقة/.test(name) ? name : `باقة ${name}`} بتغطي حملة بـ${count} شركة مع تحليل ورسالة لكل واحدة.`,
  /** Used when the live catalog has no package with AI allowances (data only). */
  packageFitData: (name: string, count: number) => `${/^(ال)?باقة/.test(name) ? name : `باقة ${name}`} بتغطي بيانات حملة بـ${count} شركة.`,
  unlocksData: (count: number) => `باقة مناسبة لـ ${count} شركة بتفتحلك بيانات الشركات المتاحة في نطاق حملتك.`,
  packageNone: "مفيش باقة واحدة بتغطي العدد ده — تقدر تقسّم الحملة أو تختار أكبر باقة.",
  rowsTitle: "شكل نتايج الحملة",
  available: "متاح",
  missing: "مش متاح",
  unlocks: (count: number) => `باقة مناسبة لـ ${count} شركة بتفتحلك الشركات المتاحة في نطاق حملتك، ومع كل واحدة تحليل ورسالة.`,
  honesty: [POLICY.noIntent, POLICY.dataVaries],
  cta: "كمّل حملتك وشوف النتايج",
  ctaLoggedIn: "كمّل للحملة",
  /** Destination-accurate CTA: signup → the free preview starts by itself. */
  ctaTrial: "ابدأ المعاينة المجانية",
  trialOffer: (n: number) => `هتعمل حسابك في خطوة واحدة، وبعدها المعاينة المجانية بتبدأ على طول: أول ${n.toLocaleString("en-US")} ${n >= 3 && n <= 10 ? "شركات" : "شركة"} حقيقية لنفس الحملة، ببيانات تواصل مخفية جزئيًا.`,
  paidOffer: "بعد ما تعمل حسابك هتختار باقة وتبدأ الحملة — ومش بيتخصم من رصيدك غير الشركات اللي تتسلّملك.",
  catalogError: "مقدرناش نجيب الباقات دلوقتي — هتشوفها بعد ما تعمل حسابك.",
} as const
