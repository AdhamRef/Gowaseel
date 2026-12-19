import { REFUND_TERMS } from "@/content/business"

/** «10 عملاء» / «50 عميل»: 3–10 take the plural. */
const clients = (n: number) => `${n.toLocaleString("en-US")} ${n >= 3 && n <= 10 ? "عملاء" : "عميل"}`

/**
 * Homepage + industry landing copy (Gomexo landing v3, Dec 19 2026 — docs/LANDING_CRO.md).
 * Flow: dark hero + numbers band → the shift (old way vs Gomexo) → how it works (3)
 * → who it's for → promises + social proof (dark band) → pricing → FAQ → final CTA.
 *
 * Rules (owner, Dec 19 2026):
 *  - The people a buyer finds are «عملاء», never «شركات».
 *  - Nothing negative on the page. The only "old way" is the struck-through gray
 *    column in the shift section and the receipt lines in the hero.
 *  - No sample industries or sellers: visitors who don't see themselves leave.
 *  - Short: eyebrows 1–3 words, no lead paragraphs.
 *  - Capability numbers only (from the taxonomy), never database or customer counts.
 * Claims that depend on a capability (AI, export, checkout, free preview) come in
 * pairs or as functions; pages pick them via getPublicCapabilities().
 */

/** Hero subheadline: shared by both headline arms and by the /for pages. */
export const HERO_SUB = {
  data: "اختار نوع النشاط والمنطقة، واستلم عملاء محتملين ببيانات التواصل المتاحة في حملة واحدة منظمة.",
  ai: "اختار نوع النشاط والمنطقة، واستلم عملاء محتملين ببيانات التواصل المتاحة في حملة واحدة منظمة، ومع كل عميل رسالة بداية تعدّلها.",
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
    /** The product window: a neutral, labelled illustration (no industry, no seller). */
    window: {
      title: "حملتك",
      tokens: { type: "نوع النشاط اللي تختاره", area: "المحافظة والمدينة", phone: "لازم تليفون" },
      cols: { client: "العميل", contact: "التواصل", available: "المتاح", status: "الحالة" },
      name: "اسم العميل",
      srName: "عميل محتمل – مثال توضيحي",
      footer: "كل عميل بمصدره وتاريخ جلبه",
      export: "تصدير Excel",
    },
    toast: { title: "عميل جديد وصل حملتك", body: "ببيانات التواصل المتاحة" },
    /** What counts against the balance: the strongest reason to trust a first payment. */
    receipt: {
      title: "بتدفع على اللي يوصلك بس",
      counted: { label: "عميل مؤهل", note: "بيتحسب من رصيدك" },
      skipped: ["عميل مكرر", "من غير بيانات تواصل"],
      skippedNote: "مش بيتحسب",
    },
  },

  /** The white card that overlaps the bottom of the hero. */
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
    old: "زمان",
    now: "مع جوميكسو",
    rows: [
      { old: "تدوير ونسخ بالساعات", now: "اختار النشاط والمنطقة، والعملاء يتجمعولك" },
      { old: "شيتات مكررة ومجهولة المصدر", now: "المكرر مش بيتحسب، والمصدر واضح" },
      { old: "متابعة من الذاكرة", now: "حالة لكل عميل: اتواصلت، مهتم، محفوظ" },
      { old: "اشتراك كل شهر", now: "دفعة واحدة، ورصيد مالوش تاريخ انتهاء" },
    ],
    result: "والنتيجة: وقت أكتر للبيع.",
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
    status: "مهتم",
  },

  /** Who it's for: one card per industry landing page (/for/[slug]). Photos: Unsplash License, illustration only. */
  audiences: {
    eyebrow: "مجالك",
    headline: "معمول لكل اللي بيبيع لأصحاب الأنشطة.",
    more: "شوف إزاي",
    credit: "Photos: Vitaly Gariev / Unsplash",
    items: [
      { slug: "marketing-agencies", title: "وكالات التسويق والإعلان", photo: "/landing/photos/team-charts.webp" },
      { slug: "software-companies", title: "البرمجة والمواقع والتطبيقات", photo: "/landing/photos/team-screen.webp" },
      { slug: "cctv-security", title: "كاميرات المراقبة والأمن", photo: "/landing/photos/evening-call.webp" },
      { slug: "b2b-suppliers", title: "الموردين والموزعين", photo: "/landing/photos/smiling-laptop.webp" },
    ],
    /** Catch-all: always the plain /start, so nobody is left out. */
    other: { title: "مجالك مختلف؟", body: "اكتب نشاطك بنفسك، ونجهزلك خطتك ببلاش." },
  },

  /** Promises (all true today: POLICY, REFUND_TERMS) + the social-proof stack. */
  trust: {
    eyebrow: "وعدنا ليك",
    headline: "ابدأ وإنت مطمّن.",
    promises: {
      charge: { title: "بتدفع على اللي يوصلك بس", body: "المكرر والناقص مش بيتحسب عليك." },
      expiry: { title: "رصيدك مالوش تاريخ انتهاء", body: "دفعة واحدة، من غير اشتراك." },
      refund: { title: "فلوسك بترجعلك كاملة", body: `في أول ${REFUND_TERMS.unusedRefundDays} يوم، لو ما استخدمتش رصيدك.`, link: "سياسة الاسترجاع" },
    },
    ribbon: {
      source: (name: string) => `البيانات من ${name}`,
      dated: "مصدر وتاريخ جلب مع كل عميل",
      own: "إنت اللي بتكلم عملاءك بطريقتك",
      support: "دعم بالعربي",
    },
  },

  pricing: {
    eyebrow: "الأسعار",
    headline: "ادفع مرة واحدة، على اللي يوصلك بس.",
    unsure: { title: "مش متأكد تختار أنهي باقة؟", body: "ابدأ بخطتك المجانية، وقرّر بعدها." },
    all: "كل تفاصيل الأسعار",
  },

  faqHeadline: "أسئلة قبل ما تبدأ",
  faqAside: {
    title: "لسه عندك سؤال؟",
    cta: "كلّمنا",
    photo: { src: "/landing/photos/phone-hand.webp", credit: "Photo: Murat Ts. / Unsplash" },
  },

  final: {
    eyebrow: "ابدأ النهارده ببلاش",
    headline: "عملاءك موجودين. يلا نوصلك ليهم.",
    lead: "خطتك في شاشتين، ببلاش ومن غير تسجيل.",
    trial: (n: number) => `معاينة ببلاش لأول ${clients(n)}`,
    chips: ["بتدفع على اللي يوصلك بس", "من غير اشتراك"],
    photo: { src: "/landing/photos/cairo-nile.webp", credit: "Photo: Hatem Ramadan / Unsplash" },
  },

  /** Mobile sticky CTA (components/public/landing/sticky-cta.tsx). */
  sticky: { micro: "ببلاش · من غير تسجيل" },
} as const
