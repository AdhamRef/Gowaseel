/**
 * State-driven dashboard (spec §12). Exactly one primary action per state.
 * Repeat suggestions are built ONLY from the user's real past campaigns.
 * Upgrade wording appears only in the `insufficient` state (a decision point).
 */
export const DASHBOARD = {
  states: {
    newUser: {
      title: "جاهز تبدأ تدوّر على شركات تناسب خدمتك؟",
      body: "حدد اللي بتبيعه ونوع الشركات والمنطقة — وهتشوف التكلفة قبل أي خصم.",
      bodyTrial: (n: string) => `عندك ${n} معاينة مجانية بنتايج حقيقية — جرّب بيها حملتك الأولى قبل ما تدفع.`,
      cta: "جهّز أول حملة",
    },
    pendingPayment: {
      title: {
        AWAITING_TRANSFER: "فاضل تحوّل وترفع إثبات التحويل",
        PENDING_REVIEW: "بنراجع تحويلك",
        NEEDS_INFO: "محتاجين معلومة عن تحويلك",
      } as Record<string, string>,
      body: {
        AWAITING_TRANSFER: "طلبك جاهز — حوّل المبلغ بالظبط على رقم فودافون كاش اللي في الطلب وارفع صورة التحويل.",
        PENDING_REVIEW: "وصلنا إثبات الدفع. هنراجع التحويل، وبمجرد الموافقة هتظهر باقتك هنا وهنبلغك.",
        NEEDS_INFO: "فريق المراجعة محتاج توضيح بسيط — افتح الطلب وشوف الملاحظة.",
      } as Record<string, string>,
      cta: { AWAITING_TRANSFER: "كمّل الدفع", PENDING_REVIEW: "تابع حالة الطلب", NEEDS_INFO: "رد على الملاحظة" } as Record<string, string>,
    },
    running: {
      title: (label: string) => `حملة ${label} شغالة`,
      cta: "افتح الحملة",
      progress: (delivered: string, requested: string) => `اتسلم ${delivered} من ${requested} شركة لحد دلوقتي`,
      duplicates: (n: string) => `واتشال ${n} مكرر من غير ما يتحسب عليك`,
      leaveHint: "مش لازم تفضل في الصفحة — هنبلغك أول ما تخلص.",
    },
    creditsReady: {
      title: "رصيدك جاهز.",
      body: "اختار نوع الشركات والمنطقة وابدأ حملة جديدة.",
      enables: (companies: string, withAi: string | null) => `رصيدك يكفي حملة لحد ${companies} شركة${withAi ? `، منهم ${withAi} بفكرة بيع ورسالة` : ""}.`,
      cta: "ابدأ حملة جديدة",
    },
    completed: {
      title: (label: string) => `حملة ${label} جاهزة`,
      body: "الشركات وبيانات التواصل المتاحة ورسايل البداية مستنياك.",
      cta: "افتح النتايج",
      export: "صدّر Excel",
      stats: { delivered: "شركة اتسلمت", withPhone: "ليها تليفون", ai: "رسالة بداية جاهزة", saved: "محفوظة عندك" },
      next: "الخطوة الجاية: افتح النتايج، انسخ رسالة البداية وعدّلها، وعلّم الشركات اللي اتواصلت معاها عشان تتابع.",
      nextSaved: "الخطوة الجاية: كمّل التواصل مع الشركات المحفوظة وعلّم اللي ردّ «مهتم».",
    },
    insufficient: {
      title: "رصيدك الحالي مش كافي لحملة زي آخر حملة.",
      body: (campaign: string, need: string, have: string) => `حملة ${campaign} محتاجة ${need}، ومعاك ${have}. تقدر تختار باقة مناسبة وتكمّل من نفس المكان.`,
      recommended: (name: string, price: string) => `الباقة اللي بتغطيها: ${name} · ${price} · دفعة واحدة`,
      none: "مفيش باقة واحدة بتغطي الحملة دي — قلّل العدد أو اختار أكبر باقة.",
      cta: "شوف الباقة المناسبة",
      secondary: "أو ابدأ حملة أصغر",
    },
  },
  balance: { title: "رصيدك", leads: "رصيد الشركات", ai: "رصيد التحليلات", trial: "معاينة مجانية", link: "رصيدك والباقات" },
  repeat: {
    title: "حملتك الجاية",
    lead: "اقتراحات من حملاتك اللي فاتت — نفس الخدمة، مكان أو نوع شركات تاني.",
    sameOfferNewArea: (target: string, area: string, newArea: string) => `جرّبت ${target} في ${area}؟ ممكن تبدأ حملة لنفس الخدمة في ${newArea}.`,
    sameAreaNewTarget: (newTarget: string, area: string) => `ابدأ حملة على ${newTarget} في ${area} بنفس الخدمة.`,
    cta: "ابدأ الحملة دي",
    honesty: "الاقتراح مبني على حملاتك بس — مش وعد بنتايج أو مبيعات.",
  },
  stages: {
    QUEUED: "الحملة في الطابور وهتبدأ أول ما الدور ييجي عليها…",
    RUNNING: "بنجمع الشركات المتاحة…",
    DEDUP: "بنراجع النتايج المتكررة…",
    AI: "بنجهّز اقتراحات التواصل…",
    DONE: "الحملة خلصت",
  },
  stageSteps: { collect: "جمع الشركات", dedup: "شيل المكرر", ai: "فكرة بيع ورسالة", done: "جاهزة" },
  tips: {
    title: "إزاي تستفيد من النتايج",
    items: [
      { key: "opener", title: "رسالة البداية", body: "افتح أي شركة، انسخ رسالة البداية، عدّلها بأسلوبك وابعتها بنفسك — جو واصل مش بيبعت نيابة عنك." },
      { key: "status", title: "تابع مين اتواصلت معاه", body: "علّم كل شركة «محفوظ» أو «اتواصلت» أو «مهتم» — هتلاقيهم في «العملاء المحفوظين» من كل حملاتك." },
      { key: "export", title: "صدّر أو جمّع", body: "نزّل الشركات Excel/CSV، أو اختار شركات من حملات مختلفة واحفظها في قائمة واحدة." },
    ],
    dismiss: "فهمت",
  },
  preview: {
    title: "دي معاينة مجانية — بيانات التواصل مخفية جزئيًا",
    bodyRun: (shown: string, target: string, credits: string) => `رصيدك يكفي: هنفتح الـ${shown} شركة دول ونكمّل حملتك لحد ${target} شركة (${credits} كريدت بحد أقصى، واللي ماتستخدمش بيرجع).`,
    bodyUnlockOnly: (shown: string, credits: string) => `رصيدك يكفي: هنفتح الـ${shown} شركة دول (${credits} كريدت).`,
    bodyBuy: (shown: string, target: string) => `عشان تفتح الـ${shown} شركة دول وتكمّل حملتك لحد ${target} شركة، اختار باقة. بعد الموافقة هترجع هنا وتكمّل بضغطة.`,
    ctaRun: (target: string) => `افتح الشركات وكمّل لـ${target}`,
    ctaUnlock: "افتح الشركات",
    ctaBuy: "اختار باقة وكمّل",
    done: "الشركات دي اتفتحت، وباقي الشركات بتتجمع في الحملة الكاملة.",
    doneCta: "افتح الحملة الكاملة",
    working: "بنفتح الشركات ونبدأ الحملة…",
  },
  basicUpsell: {
    title: "عايز فكرة بيع ورسالة لكل شركة؟",
    body: "الحملة دي «بيانات فقط». ابدأ نفس الحملة بـAI Prospecting وهتاخد ليه الشركة ممكن تناسبك ورسالة بداية تعدّلها.",
    cta: "نفس الحملة بـAI Prospecting",
  },
  researchHint: (pkg: string | null) =>
    pkg ? `البحث المتعمق مش في رصيدك. باقة ${pkg} فيها بحث متعمق لو احتجته.` : "البحث المتعمق مش في رصيدك حاليًا.",
} as const
