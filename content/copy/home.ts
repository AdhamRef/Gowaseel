import { REFUND_TERMS } from "@/content/business"

/** «10 عملاء» / «50 عميل»: 3–10 take the plural. */
const clients = (n: number) => `${n.toLocaleString("en-US")} ${n >= 3 && n <= 10 ? "عملاء" : "عميل"}`

/**
 * Homepage + industry landing copy (Gomexo, Dec 2026 conversion pass — docs/LANDING_CRO.md).
 * Flow: hero → target types → pain → cure → how it works (3) → product proof
 * → who it's for → why you can rely on it → pricing → FAQ → final CTA.
 *
 * Wording: the people a buyer finds are «عملاء» (owner decision, Dec 19 2026),
 * never «شركات». Positive framing; the hard limits (no buying intent, no
 * sending on your behalf, contacts vary) are answered once, in the FAQ.
 * Claims that depend on a capability (AI, export, checkout, free preview)
 * come in pairs or as functions; pages pick them via getPublicCapabilities().
 */

/**
 * A/B experiments (lib/experiments.ts `headline`). Variant "A" is the control.
 * A = outcome-led, B = pain-led.
 */
export const HERO_VARIANTS = {
  A: {
    headline: "لاقي عملاء جداد لخدمتك في أي منطقة في مصر.",
    lead: "لاقي عملاء جداد لخدمتك",
    accent: "في أي منطقة في مصر.",
    subheadline: "قولنا بتبيع إيه ولمين، وجوميكسو يجمعلك العملاء المحتملين في المنطقة اللي تختارها ببيانات تواصلهم في قائمة واحدة منظمة، ومع كل عميل رسالة بداية تعدّلها.",
    subheadlineData: "قولنا بتبيع إيه ولمين، وجوميكسو يجمعلك العملاء المحتملين في المنطقة اللي تختارها ببيانات تواصلهم في قائمة واحدة منظمة، وإنت تبدأ تكلمهم على طول.",
  },
  B: {
    headline: "بطّل تدوّر على عملاء بالساعات. خلّي جوميكسو يجمعهملك.",
    lead: "بطّل تدوّر على عملاء بالساعات.",
    accent: "خلّي جوميكسو يجمعهملك.",
    subheadline: "اختار نوع النشاط والمنطقة، واستلم العملاء المحتملين في حملة واحدة تتابع منها شغلك، ومع كل عميل رسالة بداية تعدّلها.",
    subheadlineData: "اختار نوع النشاط والمنطقة، واستلم العملاء المحتملين في حملة واحدة تتابع منها شغلك.",
  },
} as const

/** A/B (lib/experiments.ts `ctaCopy`). Both name the same next step: /start (free plan, no signup). */
export const CTA_VARIANTS = {
  A: "اكتشف عملاءك المحتملين",
  B: "جهّز خطة حملتك ببلاش",
} as const

/** Business types a campaign can target (the strip under the hero). */
const TARGETS = ["مطاعم وكافيهات", "عيادات أسنان", "صيدليات", "مدارس وحضانات", "جيمات", "مصانع", "مكاتب عقارات", "مراكز تجميل", "فنادق", "معارض سيارات", "سوبر ماركت", "مكاتب محاسبة"] as const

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
    eyebrow: "لأصحاب الخدمات والوكالات والموردين في مصر",
    /** «عملاء من: [مطاعم]» — rotating word under the headline. */
    rotatorLabel: "عملاء من",
    rotator: ["مطاعم", "عيادات", "صيدليات", "مدارس", "جيمات", "مصانع"],
    secondaryCta: "شوف شكل النتيجة",
    window: { title: "حملة: مطاعم في الجيزة", company: "العميل", contact: "التواصل", idea: "فكرة البيع", website: "الموقع", status: "الحالة", example: "بيانات توضيحية" },
    card: { opener: "رسالة البداية", record: "بيانات العميل", hint: "بتعدّلها وتبعتها بنفسك", status: "مهتم" },
    toast: { title: "عميل جديد في حملتك", body: "مطعم · الدقي، الجيزة" },
    /** Under the CTA. True to /start: two screens, no signup, the plan is free. */
    checks: ["الخطة ببلاش ومن غير تسجيل", "من غير اشتراك", "بتدفع على اللي يوصلك بس"],
    checkTrial: (n: number) => `أول ${clients(n)} ببلاش بعد التسجيل`,
  },

  /** The strip under the hero. */
  targets: { label: "تقدر تلاقي عملاء من", items: TARGETS },

  /** Used by results-showcase.tsx (not on the page today). */
  showcase: {
    title: "حملة: مطاعم في الجيزة",
    delivered: (n: number) => `${clients(n)} اتسلموا`,
    export: "تصدير Excel",
    save: "احفظ في قائمة",
  },

  /** Used by highlights.tsx (not on the page today). */
  highlights: {
    eyebrow: "جوه جوميكسو",
    headline: "كل اللي محتاجه عشان تلاقي عملاء وتبيعلهم، في مكان واحد.",
    lead: "من أول ما تحدد عميلك لحد ما تتابع مين كلمته — من غير ملفات متفرقة ولا بحث يدوي.",
    items: {
      search: { title: "دوّر بنوع النشاط والمنطقة", body: "اختار من أنواع نشاط جاهزة أو اكتب اللي بتدوّر عليه، وحدد المحافظة والمدينة.", chips: ["مطاعم", "عيادات أسنان", "محلات إلكترونيات", "مصانع"], area: "القاهرة · المعادي" },
      contacts: { title: "بيانات التواصل المتاحة", body: "تليفون وموقع وإيميل وعنوان حسب المتاح لكل عميل." },
      dedupe: { title: "المكرر مش بيتحسب", body: "بنشيل المكرر، وبتدفع بس على العملاء المؤهلين اللي وصلوك فعلًا." },
      tracking: { title: "متابعة كل عميل", body: "علّم مين كلمته ومين مهتم، واحفظ العملاء في قوايم ترجعلها بعدين." },
      source: { title: "المصدر وتاريخ الجلب", body: "مع كل عميل مصدر بياناته والتاريخ اللي جبناها فيه." },
      export: { title: "نزّلهم Excel أو CSV", body: "صدّر عملاءك بالعربي وكمّل شغلك في الأداة اللي تعجبك." },
      ai: { title: "فكرة بيع ورسالة بداية", body: "لكل عميل اقتراح بيربط خدمتك بنشاطه ورسالة تعدّلها وتبعتها بنفسك." },
      wallet: { title: "دفعة واحدة، والرصيد مش بينتهي", body: "مفيش اشتراك. استخدم رصيدك في أي حملة وأي وقت." },
    },
  },

  /** Pain → cure: four jobs a seller does by hand today, each answered by a real feature. */
  pains: {
    eyebrow: "عارفين الإحساس ده",
    headline: "التدوير على عملاء بياكل وقتك. جوميكسو بيخلّصهولك.",
    lead: "لو بتبيع خدمة أو منتج لأصحاب الأنشطة، أكيد جربت واحدة من دول على الأقل.",
    before: "من غير جوميكسو",
    after: "مع جوميكسو",
    items: [
      { pain: "ساعات على جوجل وفيسبوك بتنسخ أرقام واحد واحد.", cure: "بتحدد نوع النشاط والمنطقة، والعملاء يوصلوك في قائمة واحدة جاهزة." },
      { pain: "شيت مليان أرقام مكررة وناقصة، ومش عارف جت منين.", cure: "المكرر والناقص مش بيتحسب عليك، ومع كل عميل مصدره وتاريخ جلبه." },
      { pain: "مش فاكر كلمت مين، ومين قال هيرجعلك.", cure: "بتعلّم كل عميل: اتواصلت، مهتم، مش مهتم — وتحفظه في قائمة." },
      { pain: "أدوات باشتراك شهري بتدفعه حتى لو ماستخدمتهاش.", cure: "دفعة واحدة، ورصيدك مش بينتهي. تستخدمه وقت ما تحب." },
    ],
  },

  /** Mirrors the real journey: /start (2 screens) → free plan → package → delivered campaign. */
  how: {
    eyebrow: "إزاي بيشتغل",
    headline: "من فكرتك لأول عميل، في تلات خطوات.",
    lead: "من غير بحث يدوي ولا ملفات متفرقة. بتبدأ في دقيقتين، ومن غير تسجيل.",
    /** Section photos (Unsplash License, credited on the page): illustration only, not customers. */
    photo: { src: "/landing/photos/sales-call.webp", credit: "Photo: Vitaly Gariev / Unsplash" },
    overlay: { plan: "خطة الاستهداف جاهزة", target: "عيادات أسنان · القاهرة", status: "مهتم", client: "عيادة أسنان · مدينة نصر" },
    steps: {
      plan: { title: "قولنا بتبيع إيه، ولمين، وفين", body: "خدمتك ونوع العملاء والمحافظة. شاشتين من غير تسجيل." },
      reveal: { title: "شوف خطتك واختار باقة", body: "بنجهزلك خطة استهداف ببلاش، وبعدها تختار الباقة اللي تناسبك." },
      deliver: {
        title: "استلم عملاءك وابدأ تكلمهم",
        body: "العملاء بيوصلوا حملتك ببيانات التواصل المتاحة، وإنت بتكلمهم بطريقتك.",
        export: " وتقدر تنزّلهم Excel.",
        ai: " ومع كل عميل رسالة بداية تعدّلها.",
      },
    },
  },

  proof: {
    eyebrow: "هتستلم إيه",
    headline: "كل عميل في حملتك، بكل تفاصيله.",
    lead: "ده شكل العميل جوه حملتك، بمثال توضيحي.",
    photo: { src: "/landing/photos/laptop-typing.webp", credit: "Photo: Glenn Carstens-Peters / Unsplash" },
    recordLabel: "عميل من حملة «مطاعم في الجيزة»",
    parts: {
      business: { title: "بيانات النشاط", body: "الاسم ونوع النشاط والمنطقة والعنوان." },
      contacts: { title: "بيانات التواصل", body: "تليفون وموقع وإيميل حسب المتاح لكل عميل." },
      source: { title: "المصدر وتاريخ الجلب", body: "عشان تعرف البيانات دي جت منين وامتى." },
      status: { title: "متابعة التواصل", body: "علّم مين كلمته ومين مهتم، واحفظه في قائمة." },
      export: { title: "تصدير Excel و CSV", body: "نزّل عملاءك بالعربي وكمّل في أي أداة." },
      ai: { title: "فكرة بيع ورسالة بداية", body: "اقتراح تراجعه وتعدّله وتبعته بنفسك." },
    },
  },

  /** Who it's for: one card per industry landing page (/for/[slug]). Photos: Unsplash License, illustration only. */
  audiences: {
    eyebrow: "معمول ليك",
    headline: "لأي حد بيبيع خدمة أو منتج لأصحاب الأنشطة.",
    lead: "اختار مجالك وشوف إزاي جوميكسو بيلاقيلك عملاء مناسبين ليه.",
    more: "شوف إزاي",
    credit: "Photos: Vitaly Gariev / Unsplash",
    items: [
      { slug: "marketing-agencies", title: "وكالات التسويق والإعلان", body: "مطاعم وعيادات ومحلات تعرض عليهم إدارة الصفحات والإعلانات.", photo: "/landing/photos/team-charts.webp" },
      { slug: "software-companies", title: "البرمجة والمواقع والتطبيقات", body: "عيادات ومدارس ومكاتب عقارات ممكن تستفيد من سيستم أو موقع.", photo: "/landing/photos/team-screen.webp" },
      { slug: "cctv-security", title: "كاميرات المراقبة والأمن", body: "محلات ومخازن ومصانع في منطقتك تبدأ معاهم بعرض مناسب.", photo: "/landing/photos/evening-call.webp" },
      { slug: "b2b-suppliers", title: "الموردين والموزعين", body: "مطاعم وصيدليات وسوبر ماركت في منطقة توزيعك.", photo: "/landing/photos/smiling-laptop.webp" },
    ],
  },

  /** Why a first-time buyer can rely on it — every line is true today (POLICY, REFUND_TERMS). */
  assurance: {
    eyebrow: "ليه تطمن",
    headline: "بتدفع على اللي يوصلك بس. وكل حاجة واضحة قدامك.",
    photo: { src: "/landing/photos/client-call.webp", alt: "شاب بيكلم عميل في التليفون من مكتبه", credit: "Photo: Vitaly Gariev / Unsplash" },
    badge: "إنت اللي بتكلم عملاءك بطريقتك",
    items: {
      charge: { title: "بتدفع على اللي يوصلك بس", body: "المكرر والناقص مش بيتحسب عليك، واللي ماتستخدمش بيفضل في رصيدك." },
      expiry: { title: "رصيدك مش بينتهي", body: "دفعة واحدة من غير اشتراك، تستخدمه في أي حملة وأي وقت." },
      refund: { title: "فلوسك بترجعلك", body: `لو ما استخدمتش أي رصيد، تقدر تسترجع فلوسك كاملة في أول ${REFUND_TERMS.unusedRefundDays} يوم.` },
      source: { title: "مصدر كل عميل واضح", body: "مع كل عميل مصدر بياناته والتاريخ اللي جبناها فيه." },
      own: { title: "عملاءك ليك إنت", body: "إنت اللي بتكلمهم بطريقتك، وجوميكسو مش بيبعت أي حاجة باسمك.", export: "إنت اللي بتكلمهم بطريقتك، وتنزّلهم Excel وقت ما تحب." },
      support: { title: "دعم بالعربي", body: "فريق مصري يرد عليك من صفحة التواصل في أي سؤال." },
    },
    source: (names: string) => `البيانات من ${names}، ومع كل عميل تاريخ جلبها.`,
    sourceFallback: "البيانات من بيانات أعمال عامة منشورة عن الأنشطة التجارية، ومع كل عميل تاريخ جلبها.",
  },

  pricing: {
    eyebrow: "الأسعار",
    headline: "اختار باقتك، وادفع مرة واحدة بس.",
    lead: "رقم الباقة رصيد عملاء بتستخدمه في حملتك. مفيش اشتراك، والرصيد مش بينتهي.",
    all: "كل تفاصيل الأسعار",
  },

  faqHeadline: "أسئلة قبل ما تبدأ",
  faqContact: "سؤالك مش هنا؟ كلّمنا",
  faqAside: {
    title: "لسه عندك سؤال؟",
    body: "ابعتلنا من صفحة التواصل وفريقنا هيرد عليك.",
    cta: "كلّمنا",
    photo: { src: "/landing/photos/phone-hand.webp", credit: "Photo: Murat Ts. / Unsplash" },
  },

  final: {
    eyebrow: "ابدأ ببلاش النهارده",
    headline: "عملاءك موجودين في منطقتك. يلا نوصلك ليهم.",
    lead: "جهّز خطة حملتك في دقيقتين، ومن غير تسجيل.",
    trial: (n: number) => `أول ${clients(n)} حقيقيين ببلاش بعد التسجيل`,
    reassurance: ["الخطة ببلاش ومن غير تسجيل", "من غير اشتراك", "بتدفع على اللي يوصلك بس"],
    photo: { src: "/landing/photos/cairo-nile.webp", credit: "Photo: Hatem Ramadan / Unsplash" },
  },
} as const
