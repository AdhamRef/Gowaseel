import { REFUND_TERMS } from "@/content/business"

/** «10 عملاء» / «50 عميل»: 3–10 take the plural. */
const clients = (n: number) => `${n.toLocaleString("en-US")} ${n >= 3 && n <= 10 ? "عملاء" : "عميل"}`

/**
 * Homepage + industry landing copy (Gomexo landing v4, all light — docs/LANDING_CRO.md).
 * Flow: light hero panel + numbers rail → the shift (photo) → how it works (panel)
 * → promises + social proof → pricing (panel) → FAQ → final photo panel.
 *
 * Rules (owner, Dec 2026):
 *  - Nothing dark. The only "old way" is the struck gray text in the shift section
 *    and the trust receipt.
 *  - The people a buyer finds are «عملاء», never «شركات».
 *  - No sample industries or sellers: visitors who don't see themselves leave.
 *  - Short: eyebrows 1–3 words, no lead paragraphs.
 *  - Capability numbers only (from the taxonomy), never database or customer counts.
 * Claims that depend on a capability (AI, export, checkout, free preview) come in
 * pairs or as functions; pages pick them via getPublicCapabilities().
 */

/** Hero subheadline: shared by both headline arms and by the /for pages. */
export const HERO_SUB = {
  data: "اختار نوع نشاط عملائك والمنطقة، واستلم عملاء محتملين ببيانات التواصل المتاحة في حملة واحدة منظمة.",
  ai: "اختار نوع نشاط عملائك والمنطقة، واستلم عملاء محتملين ببيانات التواصل المتاحة في حملة واحدة منظمة، ومع كل عميل رسالة بداية تعدّلها.",
} as const

/**
 * A/B experiment (lib/experiments.ts `heroV3`). Variant "A" is the control.
 * A = outcome-led, B = control-led ("you decide, we collect").
 */
export const HERO_VARIANTS = {
  A: {
    headline: "لاقي عملاء جداد لشغلك في أي محافظة في مصر.",
    lead: "لاقي عملاء جداد لشغلك",
    accent: "في أي محافظة في مصر.",
  },
  B: {
    headline: "حدد مين عميلك، وجوميكسو يجمعهملك.",
    lead: "حدد مين عميلك،",
    accent: "وجوميكسو يجمعهملك.",
  },
} as const

/** A/B (lib/experiments.ts `ctaV3`). Both name the same next step: /start (free plan, no signup). */
export const CTA_VARIANTS = {
  A: "جهّز خطة عملائك ببلاش",
  B: "ابدأ ببلاش دلوقتي",
} as const

export const HOME = {
  nav: {
    links: [
      { href: "/#how", label: "إزاي بيشتغل" },
      { href: "/#pricing", label: "الأسعار" },
      { href: "/#faq", label: "أسئلة شائعة" },
    ],
    signin: "دخول",
    /** Short form of the primary CTA (same destination). /start and the plan are free. */
    cta: "ابدأ ببلاش",
    ctaHref: "/start",
  },

  hero: {
    /** Capability badge; both numbers come from the taxonomy (server/taxonomy). */
    /** «+150» is wrapped in an LTR isolate so the plus sign stays before the number in RTL text. */
    badge: { types: "نوع نشاط", governorates: "محافظة" },
    /** Under the CTA. True to /start: two screens, no signup. */
    micro: "شاشتين بس · من غير تسجيل",
    trial: (n: number) => `معاينة ببلاش لأول ${clients(n)} بعد التسجيل`,
    /** Hero figure (dark map): Egypt as a dot map, the chosen area pulses, clients light up there and land in the campaign. Neutral and labelled: no industry, seller or real names. */
    figure: {
      label: "مثال توضيحي: خريطة مصر، والعملاء المحتملين بيظهروا في المنطقة اللي اخترتها ويوصلوا حملتك ببيانات التواصل المتاحة",
      title: "حملتك",
      area: "القاهرة",
      count: "عميل محتمل وصل حملتك",
      live: "بيوصلوا دلوقتي",
      tokens: { type: "نوع النشاط اللي تختاره", area: "القاهرة", phone: "لازم تليفون" },
      name: "اسم العميل",
      footer: "كل عميل بمصدره وتاريخ جلبه",
      export: "تصدير Excel",
      ai: "رسالة بداية جاهزة",
    },
  },

  /** The numbers card that overlaps the bottom of the hero panel. */
  numbers: {
    types: "نوع نشاط جاهز تستهدفه، أو اكتب أي نشاط",
    governorates: "محافظة في مصر",
    expiry: "رصيدك مالوش تاريخ انتهاء",
    refund: { figure: `${REFUND_TERMS.unusedRefundDays} يوم`, label: "استرجاع كامل لو ما استخدمتش رصيدك" },
  },

  /** The old way (gray, struck through) vs the Gomexo way. Every "now" line is a real feature. */
  shift: {
    eyebrow: "الفرق",
    headline: "إنت ركّز في البيع. والتدوير علينا.",
    rows: [
      { old: "تدوير ونسخ بالساعات", now: "اختار النشاط والمنطقة، والعملاء يتجمعولك" },
      { old: "شيتات مكررة ومجهولة المصدر", now: "المكرر مش بيتحسب، والمصدر واضح" },
      { old: "متابعة من الذاكرة", now: "حالة لكل عميل: اتواصلت، مهتم، محفوظ" },
    ],
    /** Unsplash License, illustration only — never presented as a customer. */
    photo: { src: "/landing/photos/client-call.webp", credit: "Photo: Vitaly Gariev / Unsplash" },
  },

  /** Mirrors the real journey: /start (2 screens) → free plan → package → delivered campaign. */
  how: {
    eyebrow: "إزاي بيشتغل",
    headline: "تلات خطوات. وأولهم ببلاش.",
    start: "ابدأ من هنا · ببلاش",
    steps: {
      plan: {
        title: "قولنا بتبيع إيه، ولمين، وفين",
        body: "شاشتين، من غير تسجيل.",
        mock: { offer: "بتقدم إيه لعملائك؟", who: "مين عملاءك؟", where: "فين؟", cta: "جهّز خطتي" },
      },
      reveal: {
        title: "شوف خطتك واختار باقتك",
        body: "خطة استهداف ببلاش، وبعدها تختار رصيدك.",
        mock: { title: "خطتك جاهزة", free: "ببلاش", lines: ["أنواع النشاط المناسبة", "المنطقة", "شروط التواصل"] },
      },
      deliver: {
        title: "استلم عملاءك وابدأ",
        body: "ببيانات التواصل المتاحة، وإنت بتكلمهم بطريقتك.",
        export: " وتقدر تنزّلهم Excel.",
        ai: " ومع كل عميل رسالة بداية.",
      },
    },
  },

  /** One labelled client record (ClientRecord in lead-anatomy.tsx). */
  record: {
    name: "اسم العميل",
    srName: "عميل محتمل – مثال توضيحي",
    area: "مدينة نصر، القاهرة",
    phone: "010 •••• ••41",
    status: "اتواصلت",
  },

  /** Promises (all true today: POLICY, REFUND_TERMS) + the social-proof stack. */
  trust: {
    eyebrow: "وعدنا ليك",
    headline: "ابدأ وإنت مطمّن.",
    promises: {
      charge: { title: "بتدفع على اللي يوصلك بس" },
      expiry: { title: "رصيدك مالوش تاريخ انتهاء", body: "دفعة واحدة، من غير اشتراك." },
      refund: { title: "فلوسك بترجعلك كاملة", body: `في أول ${REFUND_TERMS.unusedRefundDays} يوم، لو ما استخدمتش رصيدك.`, link: "سياسة الاسترجاع" },
    },
    /**
     * What counts against the balance. Only the two cases the pipeline skips for
     * free (server/discovery/qualify.ts + dedupe). NEVER add «مش مطابق لشروطك»:
     * clients outside the chosen area or type ARE charged.
     */
    receipt: {
      counted: { label: "عميل وصلك", note: "بيتحسب" },
      skipped: ["عميل مكرر", "من غير بيانات تواصل"],
      skippedNote: "مش بيتحسب",
    },
  },

  pricing: {
    eyebrow: "الأسعار",
    headline: "اختار رصيدك. وادفع مرة واحدة.",
    unsure: { title: "مش متأكد تختار أنهي باقة؟", body: "ابدأ بخطتك المجانية، وقرّر بعدها." },
    all: "كل تفاصيل الأسعار",
  },

  faqEyebrow: "أسئلة شائعة",
  faqHeadline: "أسئلة قبل ما تبدأ",
  faqAside: {
    title: "لسه عندك سؤال؟",
    cta: "كلّمنا",
    /** Only with a real WhatsApp number (content/business.ts), never a placeholder. */
    whatsapp: "كلّمنا على واتساب",
    photo: { src: "/landing/photos/phone-hand.webp", credit: "Photo: Murat Ts. / Unsplash" },
  },

  final: {
    headline: "عملاءك موجودين. يلا نوصلك ليهم.",
    lead: "خطتك في شاشتين، ببلاش ومن غير تسجيل.",
    trial: (n: number) => `معاينة ببلاش لأول ${clients(n)}`,
    chips: ["بتدفع على اللي يوصلك بس"],
    photo: { src: "/landing/photos/cairo-nile.webp", credit: "Photo: Hatem Ramadan / Unsplash" },
  },

  /** Mobile sticky CTA (components/public/landing/sticky-cta.tsx). */
  sticky: { micro: "ببلاش · من غير تسجيل" },
} as const
