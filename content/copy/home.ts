import { POLICY } from "./glossary"

/** «10 شركات» / «50 شركة»: Arabic-Indic digits; 3–10 take the plural. */
const companies = (n: number) => `${n.toLocaleString("en-US")} ${n >= 3 && n <= 10 ? "شركات" : "شركة"}`

/**
 * Homepage + industry landing copy (Gomexo, Dec 2026 CRO pass — docs/LANDING_CRO.md).
 * Sections: hero → facts → how it works (3) → product proof → use cases →
 * limits → pricing → FAQ → final CTA. Each fact is explained fully ONCE.
 *
 * Claims that depend on a capability (AI, export, checkout, free preview) come
 * in pairs or as functions; pages pick them via getPublicCapabilities().
 */

/**
 * A/B experiments (lib/experiments.ts `headline`). Variant "A" is the control.
 * A = outcome-led, B = mechanism-led. Rejected: «قايمة شركات تبيع لها خدمتك»
 * (vague about what the visitor actually gets).
 */
export const HERO_VARIANTS = {
  A: {
    headline: "بدل ما تدوّر على عملاء بالساعات، لاقي الشركات المناسبة لخدمتك.",
    lead: "بدل ما تدوّر على عملاء بالساعات،",
    accent: "لاقي الشركات المناسبة لخدمتك.",
    subheadline: "حدد نوع الشركات والمنطقة، وجوميكسو يجمعلك الشركات المتاحة ببيانات تواصلها في حملة منظمة، ومع كل شركة رسالة بداية تعدّلها.",
    subheadlineData: "حدد نوع الشركات والمنطقة، وجوميكسو يجمعلك الشركات المتاحة ببيانات تواصلها في حملة منظمة.",
  },
  B: {
    headline: "اختار نوع النشاط والمنطقة، وخُد الشركات ببيانات تواصلها.",
    lead: "اختار نوع النشاط والمنطقة،",
    accent: "وخُد الشركات ببيانات تواصلها.",
    subheadline: "جوميكسو يجمعلك الشركات المتاحة في حملة واحدة تتابع منها شغلك، ومع كل شركة رسالة بداية تعدّلها.",
    subheadlineData: "جوميكسو يجمعلك الشركات المتاحة في حملة واحدة تتابع منها شغلك.",
  },
} as const

/** A/B (lib/experiments.ts `ctaCopy`). Both name the same next step: /start (free plan, no signup). */
export const CTA_VARIANTS = {
  A: "اكتشف الشركات المناسبة لخدمتك",
  B: "جهّز خطة حملتك ببلاش",
} as const

export const HOME = {
  nav: {
    links: [
      { href: "/#how", label: "إزاي بيشتغل" },
      { href: "/#pricing", label: "الأسعار" },
      { href: "/#faq", label: "أسئلة شائعة" },
    ],
    signin: "دخول",
    /** Short form of the primary CTA (same destination and wording). */
    cta: "اكتشف الشركات",
    ctaHref: "/start",
  },

  hero: {
    eyebrow: "للشركات ومقدمي الخدمات في مصر",
    secondaryCta: "شوف شكل النتيجة",
    window: { title: "حملة: مطاعم في الجيزة", company: "الشركة", contact: "التواصل", idea: "فكرة البيع", website: "الموقع", status: "الحالة", example: "بيانات توضيحية" },
    card: { opener: "رسالة البداية", record: "بيانات الشركة", hint: "بتعدّلها وتبعتها بنفسك", status: "مهتم" },
    /** Under the CTA. True to /start: two screens, no signup, the plan is free. */
    reassurance: "جهّز خطتك من غير تسجيل، وادفع بس لما تختار باقة.",
    reassuranceTrial: (n: number) => `جهّز خطتك من غير تسجيل، وبعد التسجيل أول ${companies(n)} ببلاش.`,
  },

  /** Used by results-showcase.tsx (not on the page today). */
  showcase: {
    title: "حملة: مطاعم في الجيزة",
    delivered: (n: number) => `${companies(n)} اتسلمت`,
    export: "تصدير Excel",
    save: "احفظ في قائمة",
  },

  /** The only above-the-fold summary of the commercial terms. */
  facts: {
    label: "قبل ما تبدأ",
    chargeOnDelivery: "بتدفع على الشركات اللي اتسلمتلك بس",
    noExpiry: "الرصيد مش بينتهي",
    oneTime: "دفعة واحدة من غير اشتراك",
    payment: "الدفع بفودافون كاش",
  },

  /** Used by highlights.tsx (not on the page today). */
  highlights: {
    eyebrow: "جوه جوميكسو",
    headline: "كل اللي محتاجه عشان تبدأ تبيع لشركات، في مكان واحد.",
    lead: "من أول ما تحدد عميلك لحد ما تتابع مين كلمته — من غير ملفات متفرقة ولا بحث يدوي.",
    items: {
      search: { title: "دوّر بنوع النشاط والمنطقة", body: "اختار من أنواع نشاط جاهزة أو اكتب اللي بتدوّر عليه، وحدد المحافظة والمدينة.", chips: ["مطاعم", "عيادات أسنان", "محلات إلكترونيات", "مصانع"], area: "القاهرة · المعادي" },
      contacts: { title: "بيانات التواصل المتاحة بس", body: "تليفون وموقع وإيميل وعنوان حسب المتاح لكل شركة — من غير ما نخمّن الناقص." },
      dedupe: { title: "المكرر مش بيتحسب", body: "بنشيل المكرر، وبتدفع بس على الشركات المؤهلة اللي اتسلمتلك فعلًا." },
      tracking: { title: "متابعة كل شركة", body: "علّم مين كلمته ومين مهتم، واحفظ الشركات في قوايم ترجعلها بعدين." },
      source: { title: "المصدر وتاريخ الجلب", body: "مع كل شركة مصدرها والتاريخ اللي جبناها فيه — ده تاريخ الجلب، مش تأكيد إن البيانات اتراجعت." },
      export: { title: "نزّلها Excel أو CSV", body: "صدّر الشركات اللي اتسلمتلك بالعربي وكمّل شغلك في الأداة اللي تعجبك." },
      ai: { title: "فكرة بيع ورسالة بداية", body: "لكل شركة اقتراح بيربط خدمتك بنشاطها ورسالة تعدّلها وتبعتها بنفسك." },
      wallet: { title: "دفعة واحدة، والرصيد مش بينتهي", body: "مفيش اشتراك. استخدم رصيدك في أي حملة وأي وقت." },
    },
  },

  /**
   * Real photos of Egyptian shops (Unsplash License, free for commercial use;
   * credits shown on the page). Illustration of the kind of businesses a
   * campaign finds — NOT Gomexo customers and not claimed to be in our data.
   */
  streets: {
    eyebrow: "حواليك في كل شارع",
    headline: "شركات ومحلات ممكن تبيع لها، في المنطقة اللي تختارها.",
    lead: "جوميكسو بيجمعلك المتاح منها ببيانات تواصله، بدل ما تلف عليها بنفسك.",
    caption: "صور حقيقية لمحلات في مصر، للتوضيح بس — مش من عملاء جوميكسو.",
    credit: "Photos: Mohamad Sameh, Hatem Ramadan & Aleksandra Svyripa / Unsplash",
    photos: [
      { src: "/landing/photos/cairo-shop.webp", type: "محل ساعات", area: "وسط البلد، القاهرة" },
      { src: "/landing/photos/cairo-sign.webp", type: "عطارة", area: "وسط البلد، القاهرة" },
      { src: "/landing/photos/qena-storefront.webp", type: "مكتبة", area: "قنا" },
      { src: "/landing/photos/cairo-tailor.webp", type: "ترزي وملابس", area: "وسط البلد، القاهرة" },
      { src: "/landing/photos/dahab-shop.webp", type: "محل أنتيكات", area: "دهب، جنوب سينا" },
    ],
    types: ["مطاعم", "كافيهات", "عيادات أسنان", "صيدليات", "محلات ملابس", "جيمات", "مكاتب عقارات", "مدارس", "صالونات", "ورش", "مصانع", "فنادق"],
  },

  /** Mirrors the real journey: /start (2 screens) → free plan → package → delivered campaign. */
  how: {
    eyebrow: "إزاي بيشتغل",
    headline: "تلات خطوات، من فكرتك لحملة جاهزة.",
    steps: {
      plan: { title: "قولنا بتبيع إيه، لمين، وفين", body: "خدمتك ونوع الشركات والمحافظة. شاشتين من غير تسجيل." },
      reveal: { title: "شوف خطتك واختار باقة", body: "بنجهزلك خطة استهداف ببلاش، وبعدها تختار الباقة اللي تناسبك." },
      deliver: {
        title: "استلم الشركات وابدأ تكلمهم",
        body: "الشركات بتوصل حملتك ببيانات التواصل المتاحة، وإنت اللي بتتواصل.",
        export: " وتقدر تنزّلها Excel.",
        ai: " ومع كل شركة رسالة بداية تعدّلها.",
      },
    },
  },

  proof: {
    eyebrow: "هتستلم إيه",
    headline: "كل شركة في حملتك، بتفاصيلها ومصدرها.",
    lead: "ده شكل الشركة جوه حملتك، بمثال توضيحي.",
    parts: {
      business: { title: "بيانات النشاط", body: "الاسم ونوع النشاط والمنطقة والعنوان." },
      contacts: { title: "بيانات التواصل المتاحة", body: "تليفون وموقع وإيميل حسب المتاح، من غير تخمين." },
      source: { title: "المصدر وتاريخ الجلب", body: "عشان تعرف البيانات دي اتجابت امتى." },
      status: { title: "متابعة التواصل", body: "علّم مين كلمته ومين مهتم، واحفظه في قائمة." },
      export: { title: "تصدير Excel و CSV", body: "نزّل شركاتك بالعربي وكمّل في أي أداة." },
      ai: { title: "فكرة بيع ورسالة بداية", body: "اقتراح تراجعه وتعدّله وتبعته بنفسك." },
    },
  },

  useCases: {
    eyebrow: "حسب شغلك",
    headline: "إزاي تستخدمه في شغلك",
    lead: "أمثلة توضيحية. النتايج بتختلف حسب المنطقة والنشاط.",
    labels: { sells: "بيبيع", targets: "بيستهدف", area: "فين", gets: "بيستلم", startsWith: "بيبدأ بـ" },
    items: [
      {
        slug: "freelancers",
        tab: "فريلانسر مواقع",
        seed: "category=dental-clinics&gov=cairo&city=maadi",
        sells: "تصميم وبرمجة مواقع",
        targets: "عيادات أسنان",
        area: "المعادي، القاهرة",
        gets: "العيادات المتاحة في المعادي بأرقامها، ومواقعها لو موجودة.",
        startsWith: "العيادات اللي مالهاش موقع ظاهر في البيانات المتاحة.",
        photo: { src: "/landing/photos/dental-clinic.webp", alt: "كرسي أسنان في عيادة", credit: "Atikah Akhtar / Unsplash" },
      },
      {
        slug: "cctv-security",
        tab: "كاميرات مراقبة",
        seed: "keywords=محلات إلكترونيات&gov=giza&city=faisal",
        sells: "تركيب وصيانة كاميرات المراقبة",
        targets: "محلات إلكترونيات ومخازن",
        area: "فيصل، الجيزة",
        gets: "محلات ومخازن في المنطقة اللي بتغطيها، بتليفوناتها وعناوينها المتاحة.",
        startsWith: "الأقرب لفريق التركيب، عشان المعاينة تبقى أسهل.",
        photo: { src: "/landing/photos/cctv-camera.webp", alt: "كاميرا مراقبة على حيطة", credit: "Turquo Cabbit / Unsplash" },
      },
      {
        slug: "software-companies",
        tab: "شركة برمجيات",
        seed: "category=clinics&gov=cairo&city=nasr-city",
        sells: "سيستم حجز مواعيد أونلاين",
        targets: "عيادات ومراكز طبية",
        area: "مدينة نصر، القاهرة",
        gets: "العيادات والمراكز المتاحة في مدينة نصر ببيانات التواصل المتاحة.",
        startsWith: "المراكز اللي عندها موقع، لأنها غالبًا متعودة على الأدوات الرقمية.",
        photo: { src: "/landing/photos/clinic-corridor.webp", alt: "ممر في مركز طبي", credit: "Tasha Kostyuk / Unsplash" },
      },
    ],
    cta: (tab: string) => `جرّب حملة زي دي (${tab})`,
    page: "صفحة خاصة بنشاطك",
  },

  /** The ONE place the page explains deliverables and limits in full. */
  limits: {
    eyebrow: "بوضوح",
    headline: "قبل ما تدفع: إيه اللي بتاخده، وإيه اللي مش بنوعد بيه.",
    get: {
      title: "اللي بتاخده",
      items: {
        companies: "شركات من نوع النشاط والمنطقة اللي اخترتهم",
        contacts: "بيانات التواصل المتاحة لكل شركة، ومصدرها وتاريخ جلبها",
        tracking: "حالة تواصل لكل شركة وقوايم تحفظ فيها",
        export: "تصدير Excel و CSV بالعربي",
        ai: "فكرة بيع ورسالة بداية لكل شركة تعدّلها",
      },
    },
    noPromise: {
      title: "اللي مش بنوعد بيه",
      items: [
        "مبيعات: جوميكسو مش بيعرف مين ناوي يشتري، والبيع عليك.",
        "تليفون وإيميل لكل شركة: بنعرض المتاح بس، وممكن رقم يكون اتغيّر أو نشاط يكون قفل.",
        POLICY.noBulkSend,
      ],
    },
    source: (names: string) => `البيانات من ${names}. تاريخ الجلب مش معناه إن البيانات اتراجعت.`,
    sourceFallback: POLICY.sources,
  },

  pricing: {
    eyebrow: "الأسعار",
    headline: "باقة بتدفعها مرة واحدة، على قد احتياجك.",
    lead: "رقم الباقة رصيد شركات بتستخدمه في حملتك. مفيش اشتراك.",
    all: "كل تفاصيل الأسعار",
    payment: "الدفع بفودافون كاش، والباقة بتتفعّل بعد ما فريقنا يراجع التحويل.",
  },

  faqHeadline: "أسئلة قبل ما تدفع",
  faqContact: "سؤالك مش هنا؟ كلّمنا",

  final: {
    headline: "شوف الشركات اللي ممكن تبيع لها خدمتك.",
    trial: (n: number) => `أول ${companies(n)} حقيقية ببلاش بعد التسجيل`,
    reassurance: ["الخطة ببلاش ومن غير تسجيل", "من غير اشتراك", "الدفع بفودافون كاش"],
    photo: { src: "/landing/photos/cairo-nile.webp", credit: "Photo: Hatem Ramadan / Unsplash" },
  },
} as const
