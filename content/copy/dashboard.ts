/**
 * State-driven dashboard (spec §12). Exactly one primary action per state.
 * Repeat suggestions are built ONLY from the user's real past campaigns.
 * Upgrade wording appears only in the `insufficient` state (a decision point)
 * and the calm low-balance note (80% of the last package used).
 * One vocabulary (copy.md §2): «عميل», «رصيد عملاء», «حملتك», «قايمة عملائك»,
 * «رسالة أولى». Never «كريدت», «شركة مؤهلة», «AI Prospecting».
 */
export const DASHBOARD = {
  states: {
    newUser: {
      title: "يلا نجيب أول قايمة عملاء ليك.",
      body: "اختار نوع عملائك والمنطقة، وهتشوف التكلفة قبل أي خصم.",
      bodyTrial: (n: string) => `عندك معاينة ببلاش لأول ${n} عميل. جرّبها قبل ما تدفع.`,
      cta: "جهّز أول حملة",
      preview: "قايمتك هتبقى بالشكل ده",
    },
    /** Phase 1: a saved plan that isn't paid yet («خطتك جاهزة — كمّل الدفع»). */
    planReady: {
      eyebrow: "خطتك محفوظة",
      title: (label: string) => `خطتك جاهزة: ${label}`,
      body: "فاضل خطوة واحدة: تحوّل المبلغ وترفع صورة التحويل، وبعد ما نتأكد هنبدأ نجمع عملاءك.",
      bodyNoPackage: "اختار عدد العملاء اللي محتاجهم، وبعدها تحوّل وترفع صورة التحويل.",
      order: {
        AWAITING_TRANSFER: "مستنيين التحويل",
        PENDING_REVIEW: "بنراجع تحويلك",
        NEEDS_INFO: "محتاجين منك معلومة",
      } as Record<string, string>,
      orderBody: {
        AWAITING_TRANSFER: "طلبك مفتوح. حوّل المبلغ بالظبط وارفع صورة التحويل من صفحة الطلب.",
        PENDING_REVIEW: "وصلتنا صورة التحويل وبنراجعها. أول ما نتأكد حملتك هتبدأ لوحدها وهنبلغك.",
        NEEDS_INFO: "افتح الطلب وشوف الملاحظة، وردّ عليها عشان نكمّل.",
      } as Record<string, string>,
      rows: { types: "نوع العملاء", area: "المنطقة", count: "عدد العملاء", total: "المبلغ", order: "رقم الطلب" },
      cta: "كمّل الدفع",
      ctaOrder: { AWAITING_TRANSFER: "كمّل الدفع", PENDING_REVIEW: "تابع طلبك", NEEDS_INFO: "ردّ على الملاحظة" } as Record<string, string>,
      edit: "عدّل الخطة",
      terms: "مرة واحدة · مفيش اشتراك · الرصيد مالوش تاريخ انتهاء",
    },
    pendingPayment: {
      steps: ["حوّل وارفع صورة التحويل", "بنراجع التحويل", "رصيدك يظهر هنا"],
      title: {
        AWAITING_TRANSFER: "فاضل تحوّل وترفع صورة التحويل",
        PENDING_REVIEW: "بنراجع تحويلك",
        NEEDS_INFO: "محتاجين معلومة عن تحويلك",
      } as Record<string, string>,
      body: {
        AWAITING_TRANSFER: "طلبك جاهز. حوّل المبلغ بالظبط على رقم فودافون كاش اللي في الطلب وارفع صورة التحويل.",
        PENDING_REVIEW: "وصلتنا صورة التحويل. أول ما نتأكد منها رصيدك هيظهر هنا وهنبلغك.",
        NEEDS_INFO: "محتاجين توضيح بسيط. افتح الطلب وشوف الملاحظة.",
      } as Record<string, string>,
      cta: { AWAITING_TRANSFER: "كمّل الدفع", PENDING_REVIEW: "تابع حالة الطلب", NEEDS_INFO: "ردّ على الملاحظة" } as Record<string, string>,
    },
    running: {
      title: (label: string) => `حملة ${label} شغالة`,
      cta: "افتح الحملة",
      progress: (delivered: string, requested: string) => `وصلك ${delivered} عميل من ${requested} لحد دلوقتي`,
      duplicates: (n: string) => `وشلنا ${n} مكرر من غير ما يتحسب عليك`,
      leaveHint: "مش لازم تفضل في الصفحة، هنبلغك أول ما نخلص.",
    },
    creditsReady: {
      title: "رصيدك جاهز.",
      body: "اختار نوع العملاء والمنطقة وابدأ حملة.",
      enables: (companies: string, withAi: string | null) => `رصيدك يكفي حملة لحد ${companies} عميل${withAi ? `، ومع ${withAi} منهم رسالة أولى` : ""}.`,
      cta: "ابدأ حملة جديدة",
    },
    completed: {
      title: (label: string) => `قايمة ${label} جاهزة`,
      body: "عملاءك وبيانات تواصلهم مستنيينك.",
      cta: "افتح القايمة",
      export: "نزّل Excel",
      stats: { delivered: "عميل وصلك", withPhone: "ليهم تليفون", ai: "رسالة أولى جاهزة", saved: "بتتابعهم" },
      next: "ابدأ بأول 10: كلّمهم أو ابعت واتساب، وعلّم كل واحد «اتواصلت» عشان تتابع.",
      nextSaved: "كمّل مع اللي بتتابعهم، وعلّم اللي ردّ «مهتم».",
    },
    insufficient: {
      title: "رصيدك مش مكفّي حملة زي اللي فاتت.",
      body: (campaign: string, need: string, have: string) => `حملة ${campaign} محتاجة ${need}، ورصيدك ${have}. زوّد رصيدك وكمّل من نفس المكان، حملتك محفوظة.`,
      recommended: (name: string, price: string) => `الباقة اللي بتغطيها: ${name} · ${price} · مرة واحدة`,
      none: "مفيش باقة واحدة بتغطي الحملة دي. قلّل العدد أو اختار أكبر باقة.",
      rows: { need: "الحملة محتاجة", have: "رصيدك دلوقتي" },
      cta: "شوف الباقة المناسبة",
      secondary: "أو ابدأ بعدد أقل",
    },
  },
  balance: {
    title: "رصيد عملاء",
    leads: "عميل",
    ai: "رسايل أولى",
    trial: "معاينة ببلاش",
    link: "زوّد رصيدك",
    newCampaign: "حملة جديدة",
    reserved: (n: string) => `${n} محجوز لحملة شغالة`,
    account: "حسابك",
    unpaid: "رصيدك هيظهر هنا بعد الدفع ومراجعة تحويلك.",
    unpaidNew: "اختار عدد العملاء اللي محتاجهم، ورصيدك هيظهر هنا.",
  },
  /** Low balance: 80% of the last package used. Calm, factual, one link. */
  lowBalance: {
    title: "رصيدك قرّب يخلص",
    body: (left: string, of: string) => `فاضلك ${left} عميل من ${of}. زوّد رصيدك قبل حملتك الجاية عشان ماتقفش في النص.`,
    pill: "رصيدك قرّب يخلص",
    cta: "زوّد رصيدك",
  },
  home: {
    hello: { morning: "صباح الخير", evening: "مساء الخير", plain: "أهلًا" },
    promptLabel: "اكتب نوع العملاء والمنطقة",
    promptPlaceholder: "مثلًا: مطاعم في المعادي، أو عيادات أسنان في الجيزة",
    recent: "آخر حملاتك",
    recentAll: "كل الحملات",
    recentMeta: (delivered: string, requested: string) => `${delivered} من ${requested} عميل`,
    preview: "معاينة",
    demo: "تجريبي",
    week: { title: "الأسبوع ده", delivered: "عميل وصلك", contacted: "اتواصلت", interested: "مهتم", followUp: (n: string) => `فيه ${n} عميل مستنيين متابعة` },
    activity: "آخر التحديثات",
    live: "شغالة دلوقتي",
    noPlan: {
      title: "يلا نجيب أول قايمة عملاء ليك.",
      body: "قولّنا مين عملاءك وفين، في شاشتين. هتشوف خطتك والتكلفة قبل أي دفع.",
      cta: "جهّز خطتي",
    },
  },
  /** Latest campaign's next uncalled clients, on the home stage. */
  firstClients: {
    title: "ابدأ بدول دلوقتي",
    note: "اتصل أو ابعت واتساب، وبعدها علّمه «اتواصلت» عشان يظهر اللي بعده.",
    askCall: (name: string) => `كلّمت «${name}»؟`,
    askWhatsapp: (name: string) => `بعت لـ«${name}» واتساب؟`,
    askBody: "علّمه «اتواصلت» عشان تتابع معاه.",
    askAction: "اتواصلت",
  },
  /** Home: from «وصلك» to «مهتم», in three counts. */
  progress: {
    title: "وصلت لفين مع عملاءك",
    delivered: "عميل وصلك",
    contacted: "اتواصلت معاهم",
    interested: "مهتمين",
    month: (n: string) => `${n} منهم الشهر ده`,
    link: "افتح اللي بتتابعهم",
    hint: "علّم كل عميل كلّمته، والأرقام دي هتتحرك معاك.",
  },
  /** Getting-started checklist: 3 items, the first one pre-completed (goal gradient). */
  checklist: {
    title: "ابدأ مع جوميكسو",
    progress: (done: string, total: string) => `${done} من ${total}`,
    dismiss: "اخفي القائمة",
    account: { title: "عملت حسابك", text: "خطوة وخلصت." },
    plan: { title: "جهّز خطتك", text: "لمين وفين — شاشتين." },
    first: { title: "ابدأ أول حملة", text: (trial: boolean) => (trial ? "بمعاينة ببلاش أو برصيد صغير." : "برصيد صغير، وهتشوف التكلفة قبل أي خصم."), afterPayment: "حملتك هتبدأ لوحدها بعد الدفع ومراجعة تحويلك." },
    contact: { title: "علّم أول عميل كلّمته", text: "عشان تعرف وصلت لفين مع كل واحد." },
    open: "ابدأ",
  },
  /** Getting-started checklist, first-campaign line. «معاينة» only while the free trial is on (caps.trial). */
  checklistFirstCampaign: (trial: boolean) => (trial ? "جرّب بمعاينة ببلاش أو برصيد صغير." : "ابدأ برصيد صغير، وهتشوف التكلفة قبل أي خصم."),
  repeat: {
    title: "حملتك الجاية",
    tag: "اقتراح لحملتك الجاية",
    lead: "اقتراحات من حملاتك اللي فاتت: نفس الخدمة، منطقة أو نوع عملاء تاني.",
    sameOfferNewArea: (target: string, area: string, newArea: string) => `جرّبت ${target} في ${area}؟ ممكن تبدأ حملة لنفس الخدمة في ${newArea}.`,
    sameAreaNewTarget: (newTarget: string, area: string) => `ابدأ حملة على ${newTarget} في ${area} بنفس الخدمة.`,
    cta: "ابدأ الحملة دي",
    honesty: "الاقتراح مبني على حملاتك بس، مش وعد بنتايج أو مبيعات.",
  },
  stages: {
    QUEUED: "حملتك في الدور…",
    RUNNING: "بنجمع عملاءك…",
    DEDUP: "بنشيل المكرر…",
    AI: "بنكتب الرسايل الأولى…",
    DONE: "قايمتك جاهزة",
  },
  stageSteps: { collect: "جمع العملاء", dedup: "شيل المكرر", ai: "الرسايل", done: "جاهزة" },
  tips: {
    title: "إزاي تستفيد من قايمتك",
    items: [
      { key: "opener", title: "الرسالة الأولى", body: "افتح أي عميل، انسخ الرسالة الأولى، عدّلها بأسلوبك وابعتها بنفسك. جوميكسو مش بيبعت نيابة عنك." },
      { key: "status", title: "تابع مين اتواصلت معاه", body: "علّم كل عميل «اتواصلت» أو «مهتم»، وهتلاقيهم في «بتتابعهم» من كل حملاتك." },
      { key: "export", title: "نزّل أو جمّع", body: "نزّل قايمتك Excel، أو جمّع عملاء من حملات مختلفة في قايمة متابعة واحدة." },
    ],
    /** Campaigns without first messages: the first tip is about contacting, never about a message that isn't there. */
    plain: { key: "opener", title: "كلّمهم من هنا", body: "اضغط اتصل أو واتساب جنب أي عميل. إنت اللي بتكلّمه بنفسك، جوميكسو مش بيبعت نيابة عنك." },
    dismiss: "فهمت",
  },
  preview: {
    title: "دي معاينة ببلاش، وبيانات التواصل مخفية جزئيًا",
    bodyRun: (shown: string, target: string, credits: string) => `رصيدك يكفي: هنفتح الـ${shown} عميل دول ونكمّل حملتك لحد ${target} عميل (${credits} عميل من رصيدك بحد أقصى، واللي ماتستخدمش بيرجعلك).`,
    bodyUnlockOnly: (shown: string, credits: string) => `رصيدك يكفي: هنفتح الـ${shown} عميل دول (${credits} عميل من رصيدك).`,
    bodyBuy: (shown: string, target: string) => `عشان تفتح الـ${shown} عميل دول وتكمّل لحد ${target}، اختار رصيد. بعد ما نتأكد من التحويل هترجع هنا وتكمّل بدوسة.`,
    ctaRun: (target: string) => `افتح العملاء وكمّل لـ${target}`,
    ctaUnlock: "افتح العملاء",
    ctaBuy: "اختار رصيد وكمّل",
    done: "العملاء دول اتفتحوا، والباقي بيتجمع في الحملة الكاملة.",
    doneCta: "افتح الحملة الكاملة",
    working: "بنفتح العملاء ونبدأ الحملة…",
  },
  basicUpsell: {
    title: "عايز رسالة أولى جاهزة لكل عميل؟",
    body: "الحملة دي من غير رسايل. ابدأ نفس الحملة بالرسايل، ومع كل عميل سبب اختياره ورسالة تعدّلها.",
    cta: "نفس الحملة بالرسايل",
  },
  researchHint: (pkg: string | null) =>
    pkg ? `قراية موقع العميل مش في رصيدك. ${/^(ال)?باقة/.test(pkg) ? pkg : `باقة ${pkg}`} فيها قراية موقع العميل لو احتجتها.` : "قراية موقع العميل مش في رصيدك حاليًا.",
} as const

/**
 * Show the free-preview balance only when the trial is really on (caps.trial,
 * served as `trial.available` by /api/packages) AND something is left.
 * The wallet's trialRemaining alone reads the config limit, not caps.trial.
 */
export function showTrialBalance(trialAvailable: boolean | undefined, remaining: number): boolean {
  return trialAvailable === true && remaining > 0
}
