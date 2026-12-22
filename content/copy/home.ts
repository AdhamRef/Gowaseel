import { REFUND_TERMS } from "@/content/business"

/** «10 عملاء» / «50 عميل»: 3–10 take the plural. */
const clients = (n: number) => `${n.toLocaleString("en-US")} ${n >= 3 && n <= 10 ? "عملاء" : "عميل"}`

/**
 * Homepage + industry landing copy — Direction B «كشف حساب عملاءك» (Dec 21 2026).
 * The brief is MESSAGING.md; rewrites from .audit/reports/copy.md §3–§4.
 * Flow: hero (brief bar + live statement) → key facts + founder → before/after
 * → how it works (tracker) → what arrives (one annotated line + what counts)
 * → proof (real reviews only) → pricing (receipts) → FAQ → final (the vault band).
 *
 * Rules (owner, Dec 2026):
 *  - CTAs promise getting clients, never «اشتري/ادفع». Payment shows up inside
 *    the /start flow and in the pricing section, which stays on the page.
 *  - «ببلاش» describes the PLAN, never the clients.
 *  - The people a buyer finds are «عملاء», never «شركات».
 *  - One noun per stage: «خطة» (free, before payment) · «حملة» (the paid run) · «قايمة عملاء» (what arrives).
 *  - Nothing negative: the "old way" is only quiet gray struck-through text.
 *  - Capability numbers only (from the taxonomy), never database or customer counts. No «0» stat.
 * Claims that depend on a capability (AI, export, free preview) come in pairs or
 * as functions; pages pick them via getPublicCapabilities().
 */

/** Hero subheadline: shared by both headline arms. /for pages use their own `heroSub` (industries.ts). */
export const HERO_SUB = {
  data: "أيًا كان النشاط اللي بتبيعله، حدد النوع والمنطقة، وجوميكسو يجمعلك قايمة عملاء ببيانات التواصل المتاحة.",
  ai: "أيًا كان النشاط اللي بتبيعله، حدد النوع والمنطقة، وجوميكسو يجمعلك قايمة عملاء ببيانات تواصلهم، ومع كل عميل رسالة أولى تعدّلها وتبعتها.",
} as const

/**
 * A/B experiment `heroV4` (lib/experiments.ts): headline AND its CTA together.
 * A = outcome-led (control), C = pain-led. Both CTAs go to the same place (/start)
 * and share one button style and colour (the test is the words only).
 * Arm C follows MESSAGING.md (copy.md §3): «…بالساعات. …في قايمة واحدة.».
 */
export const HERO_VARIANTS = {
  A: {
    headline: "عملاء جداد لشغلك، من غير ما تدوّر بنفسك.",
    lead: "عملاء جداد لشغلك،",
    accent: "من غير ما تدوّر بنفسك.",
    cta: "لاقيلي عملائي",
  },
  C: {
    headline: "بطّل تدوّر على عملاء بالساعات. خلّيهم يوصلولك في قايمة واحدة.",
    lead: "بطّل تدوّر على عملاء بالساعات.",
    accent: "خلّيهم يوصلولك في قايمة واحدة.",
    cta: "جهّز قايمة عملائي",
  },
} as const

/**
 * Homepage hero (Dec 22 2026, owner's pick: «client list»): says it's a LIST, by type and area.
 * heroV4 is paused on the homepage while this runs; test it later under a new key.
 */
export const HERO_LIST = {
  headline: "قايمة عملاء لشغلك، بالنوع والمنطقة اللي تختارها.",
  lead: "قايمة عملاء لشغلك،",
  accent: "بالنوع والمنطقة اللي تختارها.",
  cta: "جهّز قايمة عملائي",
} as const

export type HeroArm = keyof typeof HERO_VARIANTS

export const HOME = {
  nav: {
    links: [
      { href: "/#how", label: "إزاي بيشتغل" },
      { href: "/pricing", label: "الأسعار" },
      { href: "/#faq", label: "أسئلة شائعة" },
    ],
    signin: "دخول",
    /** Short form of the primary CTA (same destination): makes it clear the click is free. */
    cta: "جهّز خطتك ببلاش",
    ctaHref: "/start",
    menu: "القائمة",
    openMenu: "افتح القائمة",
    contact: "تواصل معانا",
    skip: "انتقل للمحتوى",
  },

  hero: {
    /** Capability badge; both numbers come from the taxonomy (server/taxonomy). */
    badge: { types: "نوع نشاط", governorates: "محافظة" },
    /** Under the CTA. True to /start: two screens, no signup; the PLAN is free. */
    micro: "خطتك ببلاش · من غير تسجيل ولا دفع",
    /** Founder line under the CTA (only once FOUNDER is enabled with a name). */
    founder: { role: "صاحب جوميكسو", note: "عندك سؤال قبل ما تبدأ؟ كلّمني واتساب، وهرد بنفسي.", cta: "كلّمني واتساب", waText: "أهلًا أدهم، عندي سؤال عن جوميكسو" },
    trial: (n: number) => `معاينة ببلاش لأول ${clients(n)} بعد التسجيل`,
    /** The brief bar: optional; whatever is picked is carried into /start. */
    picker: {
      label: "حدد عملاءك",
      type: "نوع العملاء",
      typeAny: "أي نوع نشاط",
      gov: "المحافظة",
      govAny: "أي محافظة",
      hint: "اختياري، وتقدر تغيّره بعدين",
      searchType: "دوّر على نوع عملائك…",
      searchGov: "دوّر على المحافظة…",
      emptyType: "مفيش نشاط بالاسم ده. تقدر تكتبه في الخطوة الجاية.",
      emptyGov: "مفيش محافظة بالاسم ده.",
      quick: "عملاء بيشتغل معاهم ناس زيك:",
    },
    /** One reassurance line under the button (true to /start: the PLAN is free, no signup, no payment). */
    calm: { lead: "هتشوف خطتك ببلاش الأول،", rest: "من غير تسجيل ولا دفع." },
    /**
     * The showpiece beside the copy (hero-figure.tsx): the visitor's list built in
     * three scenes. Illustrative: «kind · place» rows, masked numbers, one caption.
     */
    figure: {
      label: "مثال توضيحي: بتختار نوع العملاء والمحافظة، قايمتك بتتجمّع والمكرر بيتشال، وبعدها بتفتح العميل وتكلّمه وتعلّم حالته",
      /** Until the visitor picks, NO client type or area is named: a named one reads as «not for me» (owner, Dec 22 2026). */
      neutral: { title: "قايمة عملائك", one: "عميل", type: "أي نوع نشاط", gov: "أي محافظة", area: "منطقتك" },
      steps: ["بتختار", "بتتجمّع", "بتكلّمهم"],
      state: ["مستنيين اختيارك", "قايمتك جاهزة", "بتتابع عملاءك"],
      gathering: "بنجمّع قايمتك…",
      ask: "بتبيع لمين وفين؟",
      duplicate: "مكرر",
      dropped: "المكرر اتشال، ومش بيتحسب عليك",
      source: "بيانات أعمال عامة، بتاريخ جمعها",
      call: "اتصل",
      whatsapp: "واتساب",
      map: "خريطة",
      pause: "وقّف العرض",
      play: "شغّل العرض",
      caption: "مثال توضيحي — مش بيانات حقيقية",
    },
  },

  /** Key facts box under the hero (bank "key facts" strip). No zero, no ∞. */
  facts: {
    label: "بالأرقام",
    types: "نوع نشاط تستهدفه، أو اكتب أي نشاط",
    governorates: "محافظة في مصر",
    once: { figure: "دفعة واحدة", label: "من غير اشتراك ولا تجديد" },
    expiry: { figure: "رصيد مفتوح", label: "مالوش تاريخ انتهاء" },
  },

  /** The old way (gray, struck through) vs the Gomexo way. Every "now" line is a real feature. Pains are in customers' words (MESSAGING.md). */
  shift: {
    eyebrow: "قبل وبعد",
    headline: "إنت ركّز في البيع. والتدوير علينا.",
    oldLabel: "التدوير بنفسك",
    nowLabel: "مع جوميكسو",
    sheet: { title: "أرقام.xlsx", dup: "مكرر", source: "منين؟" },
    rows: [
      { old: "ساعات بتنسخ أرقام واحد واحد", now: "بتختار، والقايمة بتتجمّع لوحدها" },
      { old: "أرقام مكررة ومش عارف جاية منين", now: "المكرر بيتشال، ومع كل عميل مصدره" },
      { old: "الشغل يقف لما المعارف تخلص", now: "حملة جديدة لأي محافظة، وقت ما تحب" },
    ],
  },

  /** Mirrors the real journey: /start (2 screens) → free plan → balance → delivered campaign. */
  how: {
    eyebrow: "إزاي بيشتغل",
    headline: "تلات خطوات. وأولهم ببلاش.",
    start: "جهّز خطتك ببلاش",
    examples: "الشاشات مثال توضيحي",
    free: "ببلاش",
    steps: {
      plan: {
        title: "قولنا بتبيع لمين وفين",
        body: "شاشتين، من غير تسجيل ولا دفع.",
        mock: { who: "نوع عملائك", where: "محافظتك", cta: "جهّز خطتي" },
      },
      reveal: {
        title: "شوف خطتك، واختار العدد",
        body: "الخطة ببلاش. عجبتك؟ اختار العدد وادفع مرة واحدة.",
        mock: { title: "خطتك", lines: [{ k: "النوع", v: "اللي تختاره" }, { k: "المنطقة", v: "اللي تختارها" }, { k: "العدد", v: "اللي يناسبك" }] },
      },
      deliver: {
        title: "استلم عملاءك وكلّمهم",
        body: "قايمتك جاهزة ببيانات التواصل المتاحة.",
        export: " وتقدر تنزّلهم Excel.",
        ai: " ومع كل عميل رسالة أولى.",
      },
    },
  },

  /** One labelled client line (step 3 of how it works). */
  record: {
    name: "عميل من اختيارك",
    srName: "عميل محتمل – مثال توضيحي",
    area: "منطقتك",
    phone: "01012345541",
    status: "جديد",
  },

  /**
   * What arrives + what you pay. Every line is true today:
   * POLICY, REFUND_TERMS, the campaign statuses and the gated export/AI.
   */
  value: {
    eyebrow: "اللي بيوصلك",
    headline: "اللي بيوصلك واضح. واللي بتدفعه أوضح.",
    record: {
      title: "كل عميل بأرقامه ومكانه ومصدره",
      body: "سطر واحد لكل عميل: نوعه ومنطقته، بيانات التواصل المتاحة، ومصدره وتاريخ جلبه. وإنت بتعلّم حالته وإنت بتكلمه.",
      sample: { name: "اسم العميل", sub: "نوع نشاطه · منطقته", phone: "010 •••• ••41", source: "بيانات أعمال عامة", date: "اتجاب النهارده" },
      /** Homepage card: one line and the four things on it (notes stay for /pricing). */
      short: { title: "كل عميل ومعاه طريقة توصله", body: "بيانات التواصل المتاحة، ومكانه، ومصدره. كله قدامك." },
      notes: [
        { n: 1, title: "نوعه ومنطقته", body: "بندوّر حسب اختيارك، ونوع النشاط زي ما هو مسجّل في المصدر." },
        { n: 2, title: "بيانات التواصل المتاحة", body: "تليفون، موقع، خريطة، حسب المنشور." },
        { n: 3, title: "مصدره وتاريخ جلبه", body: "عشان تعرف جه منين وإمتى." },
        { n: 4, title: "واحد من رصيدك", body: "بيتحسب بس لو وصلك فعلًا." },
      ],
    },
    status: {
      title: "تابع كل عميل بحالته",
      flow: ["جديد", "اتواصلت", "مهتم"],
    },
    export: { title: "نزّلهم Excel", body: "ملف جاهز، ومعاه رابط كل عميل على الخريطة." },
    ai: { title: "رسالة أولى لكل عميل", body: "تعدّلها وتبعتها إنت بنفسك." },
    charge: { title: "بتدفع على اللي يوصلك بس", body: "المكرر واللي من غير بيانات تواصل مش بيتحسبوا من رصيدك.", receiptTitle: "إيه اللي بيتحسب من رصيدك" },
    /**
     * What counts against the balance. Only the cases the pipeline skips for
     * free (server/discovery/qualify.ts + dedupe). NEVER add «مش مطابق لشروطك»:
     * clients outside the chosen area or type ARE charged.
     */
    receipt: {
      counted: { label: "عميل وصلك", note: "بيتحسب" },
      skipped: ["عميل مكرر", "من غير بيانات تواصل"],
      skippedNote: "مش بيتحسب",
      /** Tiny labels for the homepage tile. */
      mini: { counted: "وصلك", skipped: ["مكرر", "من غير تواصل"] },
    },
    expiry: { title: "رصيدك مالوش تاريخ انتهاء", body: "دفعة واحدة، من غير اشتراك ولا تجديد. استخدمه وقت ما تحب." },
    refund: {
      title: "غيّرت رأيك؟ تمن الرصيد اللي ما استخدمتوش بيرجعلك",
      body: `اطلب الاسترجاع خلال أول ${REFUND_TERMS.unusedRefundDays} يوم من التفعيل، ونرجّعلك تمن العملاء اللي ما استلمتهمش بنفس سعر العميل في باقتك، على نفس محفظة فودافون كاش.`,
      short: { title: "غيّرت رأيك؟ استرد تمن اللي ما استخدمتوش", body: `خلال أول ${REFUND_TERMS.unusedRefundDays} يوم من التفعيل، على نفس محفظة فودافون كاش.` },
      link: "سياسة الاسترجاع",
    },
  },

  pricing: {
    eyebrow: "الأسعار",
    headline: "ادفع مرة واحدة. من غير اشتراك.",
    unsure: { title: "مش متأكد تختار أنهي باقة؟", body: "ابدأ بخطتك المجانية، وقرّر بعدها." },
    all: "كل تفاصيل الأسعار",
    /** Under the cards: what the number means, in one line (the full note is on /pricing). */
    balance: "العدد ده رصيد بتستخدمه في حملاتك، واللي ما تستخدموش بيفضل ليك.",
    pay: "الدفع بـ",
    from: (price: string, n: string) => `من ${price} جنيه لـ${n} عميل.`,
    after: (n: string) => `بعدها الباقة فيها ${n}.`,
    planFirst: "هتشوف خطتك ببلاش الأول",
    /** The three doubts about a wallet transfer. Same facts as the «wallet» and «topup» FAQ answers. */
    safe: {
      owner: "اسم صاحب المحفظة بيظهرلك قبل ما تأكد التحويل",
      review: "بنراجع التحويل في مواعيد العمل، وبعدها رصيدك بيتفعّل",
      refund: (days: string) => `ما استخدمتش رصيدك؟ استرد تمنه خلال ${days} يوم`,
    },
    unit: (n: string) => `يعني ${n} جنيه للعميل`,
    save: (n: string) => `أقل ${n}% من سعر العميل في الأساسية`,
    clients: "عميل",
  },

  faqEyebrow: "أسئلة شائعة",
  faqHeadline: "اللي بيسألوه قبل ما يبدأوا",
  faqMore: (n: number) => `شوف ${n} أسئلة كمان`,
  faqTopics: { all: "الكل", payment: "الدفع", data: "البيانات", refund: "الاسترجاع", privacy: "الخصوصية" },
  faqAside: {
    title: "لسه عندك سؤال؟",
    body: "اسألني على واتساب، وهرد عليك بنفسي.",
    sign: "أدهم",
    cta: "كلّمنا",
    /** Only with a real WhatsApp number (content/business.ts), never a placeholder. */
    whatsapp: "كلّمني واتساب",
    hours: "مواعيد الرد",
  },

  final: {
    headline: "عملاءك موجودين. يلا نوصلك ليهم.",
    lead: "خطتك في شاشتين، ببلاش ومن غير تسجيل.",
    trial: (n: number) => `معاينة ببلاش لأول ${clients(n)}`,
    chips: ["بتدفع على اللي يوصلك بس", "مرة واحدة، من غير اشتراك", "رصيدك مالوش تاريخ انتهاء"],
  },

  /** Mobile sticky CTA (components/public/landing/sticky-cta.tsx). */
  sticky: { micro: "خطتك ببلاش" },
} as const
