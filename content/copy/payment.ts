/**
 * Manual Vodafone Cash payment UX (spec §11). Never claim confirmation before
 * admin approval; never promise an approval time unless the owner set one
 * (`support.reviewWindowMinutes`). One vocabulary: «عميل» / «رصيد عملاء».
 * Keys match PaymentOrderStatus in prisma/schema.prisma.
 */
export const PAYMENT = {
  /** Card/wallet (Paymob): the order turns paid only from the gateway's signed confirmation. */
  card: {
    waitingTitle: "بنأكد الدفع",
    waitingBody: "لو دفعت بالكارت أو المحفظة، الصفحة دي هتتحدث لوحدها أول ما بوابة الدفع تأكد العملية. لو لسه مادفعتش، كمّل الدفع من الزرار.",
    resume: "كمّل الدفع بالكارت",
    cta: "ادفع بالكارت أو المحفظة",
  },
  headline: "فاضل تحوّل وترفع الصورة، وحملتك تبدأ.",
  /** The transfer tracker: «١ حوّل · ٢ ارفع الصورة · ٣ بنراجع ونشغّل». */
  steps: ["حوّل المبلغ", "ارفع صورة التحويل", "بنراجع ونشغّل حملتك"],
  /** Orders without a saved plan only add balance: nothing starts by itself, so never promise a campaign. */
  topUp: {
    headline: "فاضل تحوّل وترفع الصورة، ورصيدك يتضاف.",
    lastStep: "بنراجع ونضيف رصيدك",
    lastStepMeta: "مراجعة يدوية، وبعدها رصيدك يتضاف",
    pendingBody: "هنراجع التحويل ونتأكد إن المبلغ وصل المحفظة. أول ما يتأكد، رصيدك بيتضاف وهنبعتلك إشعار. مش لازم تفضل في الصفحة.",
    nextBalance: "رصيدك يتضاف، وتبدأ حملتك وقت ما تحب.",
  },
  summaryTitle: "طلبك",
  exactAmount: "حوّل المبلغ ده بالظبط",
  toNumber: "على رقم فودافون كاش",
  recipient: "اسم صاحب المحفظة",
  recipientHint: "هيظهرلك في فودافون كاش قبل ما تأكد التحويل.",
  reference: "رقم الطلب",
  referenceHint: "اكتبه في الملاحظة لو التطبيق بيسمح.",
  copy: "انسخ",
  copied: "اتنسخ",
  copyFailed: "مقدرناش ننسخ — انسخه بإيدك",
  proofTitle: "ارفع صورة التحويل",
  proofHint: "سكرين شوت لرسالة التأكيد من فودافون كاش. لو فيها رقم العملية، اكتبه تحت عشان المراجعة تخلص أسرع.",
  submit: "ابعت صورة التحويل",
  submitting: "بنرفع الصورة…",
  afterApproval: "بعد الموافقة هترجع لحملتك على طول.",
  status: {
    AWAITING_TRANSFER: { title: "مستنيين تحويلك", body: "حوّل المبلغ بالظبط على الرقم ده، وارفع صورة التحويل هنا." },
    PENDING_REVIEW: {
      title: "استلمنا صورة التحويل",
      body: "هنراجع التحويل ونتأكد إن المبلغ وصل المحفظة. أول ما يتأكد، رصيدك بيتضاف وحملتك تبدأ لوحدها، وهنبعتلك إشعار. مش لازم تفضل في الصفحة.",
    },
    NEEDS_INFO: { title: "محتاجين حاجة صغيرة عشان نفعّل طلبك", body: "اقرا الملاحظة دي، وارفع صورة أوضح أو اكتب رقم العملية. فلوسك مش ضايعة، الطلب مستنيك." },
    APPROVED: { title: "اتأكدنا من تحويلك", body: "رصيدك اتضاف لحسابك. ابدأ حملتك وقت ما تحب، الرصيد مالوش تاريخ انتهاء." },
    REJECTED: { title: "مقدرناش نلاقي التحويل ده", body: "السبب مكتوب تحت. لو حوّلت فعلًا، ارفع صورة أوضح أو كلّمنا ومعاك رقم الطلب، وهنراجعه تاني بنفسنا." },
    EXPIRED: { title: "الطلب ده انتهى", body: "انتهى قبل ما يوصل تحويل. لو حوّلت بعد ميعاده، كلّمنا برقم الطلب. ولو لسه، اعمل طلب جديد." },
    CANCELLED: { title: "الطلب اتلغى", body: "تقدر تعمل طلب جديد في أي وقت." },
  } as Record<string, { title: string; body: string }>,
  pendingBanner: "تحويلك تحت المراجعة. هنبلغك أول ما يتفعّل.",
  /** Approval notification when the order was bought from a campaign. */
  approvedNotification: (campaign: string) => `باقتك اتفعلت — كمّل حملة ${campaign}`,
  // Plan names already say «باقة …» / «الباقة …».
  approvedTitle: (pkg: string) => (/^(ال)?باقة/.test(pkg) ? `${pkg} اتفعلت` : `باقة ${pkg} اتفعلت`),
  approvedBody: (credits: number, ai: number, research: number, resume: boolean) =>
    `اتضاف لرصيدك ${credits} عميل${ai ? `، ومعاهم ${ai} رسالة أولى` : ""}${research ? `، و${research} قراية موقع عميل` : ""}.${resume ? " حملتك محفوظة بكل اختياراتها — افتحها وابدأ." : " ابدأ حملة وقت ما تحب، الرصيد مالوش تاريخ انتهاء."}`,
  /** Order page / dashboard: the campaign the order belongs to. */
  forCampaign: (campaign: string) => `الطلب ده لحملة: ${campaign}`,
  resumeCta: "كمّل حملتك",
  newCampaignCta: "ابدأ حملة",
  /** Plan orders: the campaign starts by itself on approval — never ask them to start it. */
  launchedTitle: "حملتك بدأت",
  launchedBody: (campaign: string | null) =>
    `رصيدك اتضاف، وبنجمع عملاء ${campaign ? `حملة ${campaign}` : "حملتك"} دلوقتي. هنبلغك أول ما يخلصوا، ومش لازم تفضل في الصفحة.`,
  launchedCta: "تابع حملتك",
  /** Plan order approved but the automatic start needs the customer (launch failed). */
  planNeedsStepBody: "رصيدك اتضاف. حملتك محتاجة خطوة منك عشان تبدأ — افتح خطتك.",
  planCta: "افتح خطتك",
  approvedBanner: (campaign: string) => `باقتك اتفعلت — كمّل حملة ${campaign}`,
  approvedBannerBody: "حفظنالك كل اختياراتك. افتح الحملة، راجع التكلفة وابدأ.",
  noApprovalTime: "بنراجع كل تحويل يدويًا، فمش بنقدر نحدد ميعاد بالظبط — وهنبلغك أول ما يخلص.",
  proofNote: "رفع الصورة لوحده مش بيفعّل الطلب. بنتأكد إن المبلغ وصل المحفظة الأول، عشان نحميك من أي حد يستخدم صورة مزوّرة.",

  /** WP4: the confirm-and-pay screen (`/dashboard/credits`). CTAs promise the outcome, never «اشتري». */
  checkout: {
    planPaidTitle: "الخطة دي مدفوعة",
    planPaidBody: "الباقة اللي هتختارها هتزوّد رصيدك بس، ومش هتبدأ حملة لوحدها.",
    titlePlan: "أكّد خطتك وحوّل",
    descriptionPlan: "اختار عدد العملاء، وحوّل بفودافون كاش. بنفعّل رصيدك وحملتك تبدأ أول ما نتأكد من التحويل.",
    title: "رصيدك",
    description: "رصيد عملائك، باقاتك وطلبات الدفع. مش بيتخصم من رصيدك غير العملاء اللي يوصلوك.",
    planLabel: "خطتك",
    planLink: "شوف خطتك",
    pickTitle: "اختار عدد العملاء",
    pickHint: "دفعة واحدة. الرصيد مالوش تاريخ انتهاء، واللي ماتستخدمهوش بيفضل معاك.",
    recommendedTag: "بننصح بيها",
    chosen: "اخترت دي",
    choose: "اختار دي",
    clientsUnit: "عميل",
    perClient: (egp: string) => `يعني ${egp} للعميل`,
    rows: {
      clients: "عدد العملاء",
      perClient: "سعر العميل",
      perClientValue: (egp: string) => `حوالي ${egp}`,
      messages: "رسالة أولى لكل عميل",
      messagesShort: "رسايل أولى",
      siteReads: "قراية موقع العميل",
      expiry: "الصلاحية",
      expiryValue: "مفتوحة",
      subscription: "الاشتراك",
      subscriptionValue: "مفيش",
      campaign: "الحملة",
      method: "طريقة الدفع",
      methodValue: "فودافون كاش",
    },
    total: "الإجمالي",
    priceFixed: "السعر ده ثابت في طلبك، ومفيش أي رسوم زيادة.",
    /** «حوّل 799 جنيه وابدأ حملتك» */
    cta: (amount: string) => `حوّل ${amount} وابدأ حملتك`,
    ctaTopUp: (amount: string) => `حوّل ${amount} وزوّد رصيدك`,
    /** Phone bar: it shows before the terms are read, so it says nothing is paid yet. */
    barCta: "كمّل الطلب",
    barNote: "مفيش خصم دلوقتي",
    busy: "بنجهز طلبك…",
    nextStepNote: "رقم المحفظة ورقم طلبك هيظهروا في الخطوة الجاية. مفيش أي خصم من غير ما تحوّل بنفسك.",
    receiverLine: (name: string) => `هتحوّل لمحفظة باسم ${name}`,
    howTitle: "الدفع بيتم إزاي",
    howMeta: ["من تطبيق فودافون كاش، على الرقم اللي هيظهرلك", "سكرين شوت لرسالة التأكيد", "مراجعة يدوية، وحملتك تبدأ لوحدها"],
    disabledTitle: "الدفع متوقف مؤقتًا",
    disabledBody: "مش بنقبل تحويلات دلوقتي.",
    contact: "تواصل معانا",
    emptyTitle: "مفيش باقات متاحة دلوقتي",
    emptyBody: "ارجع تاني قريب أو تواصل معانا.",
    openOrderTitle: "عندك طلب مفتوح",
    openOrderForPlan: "عندك طلب مفتوح للخطة دي — كمّل التحويل بدل ما تعمل طلب جديد.",
    openOrderSent: "استلمنا طلب الدفع للخطة دي، ومش محتاج تحوّل تاني.",
    openOrderCta: "كمّل طلبك",
    /** The transfer is already under review: nothing left to complete. */
    openOrderFollow: "تابع طلبك",
    needsInfoTitle: "عندك طلب محتاج منك حاجة صغيرة",
    needsInfoCta: "افتح الطلب",
    shortfall: (parts: string) => `ناقصك للحملة دي: ${parts}.`,
  },

  /** WP4: balance summary and history. */
  balance: {
    title: "رصيد العملاء",
    zeroLine: "رصيدك دلوقتي: 0 عميل. أول باقة بتتفعل بعد ما نراجع التحويل.",
    unit: "عميل",
    perClient: "كل عميل يوصلك بياخد واحد من رصيدك",
    perClientN: (n: string) => `كل عميل يوصلك بياخد ${n} من رصيدك`,
    reserved: (n: string) => `${n} محجوز لحملة شغالة`,
    messages: (n: string) => `${n} رسالة أولى`,
    siteReads: (n: string) => `${n} قراية موقع`,
    previews: (n: string) => `${n} معاينة مجانية`,
    enough: (n: string) => `رصيدك يكفي حملة لحد ${n} عميل.`,
    tabs: { buy: "زوّد رصيدك", history: "السجل" },
    ordersTitle: "طلبات الدفع",
    ordersEmpty: "مفيش طلبات دفع لسه",
    ordersEmptyBody: "أول ما تختار باقة، طلبك وحالته هيظهروا هنا.",
    ledgerTitle: "حركة الرصيد",
    ledgerEmpty: "مفيش حركات لسه",
    ledgerEmptyBody: "أول ما رصيدك يتفعّل أو تبدأ حملة، الحركات هتظهر هنا.",
    ledgerHead: ["الحركة", "التاريخ", "المتاح", "المحجوز", "الرصيد بعدها"],
    ordersHead: ["الطلب", "التاريخ", "المبلغ", "الحالة", ""],
    continue: "كمّل",
    details: "التفاصيل",
    after: (available: string, reserved: string) => `متاح ${available} · محجوز ${reserved}`,
  },

  /** WP4: the waiting screen (PENDING_REVIEW). */
  wait: {
    reviewing: "في انتظار المراجعة",
    whoReviews: "كل تحويل بيتراجع يدويًا قبل ما رصيدك يتفعّل",
    hours: (h: string) => `مواعيد المراجعة: ${h}`,
    window: (label: string) => `بنراجع كل تحويل في مدة أقصاها ${label} في مواعيد العمل.`,
    manual: "بنراجع كل تحويل يدويًا",
    nextTitle: "اللي هيحصل بعد كده",
    next: ["نتأكد إن المبلغ وصل المحفظة.", "رصيدك يتضاف وحملتك تبدأ لوحدها.", "نبعتلك إشعار في حسابك. مش لازم تفضل في الصفحة."],
    since: (when: string) => `وصلتنا الصورة ${when}`,
  },

  /** WP4: founder card next to the money. Real person (content/business.ts), never invented. */
  founder: {
    line: "كل تحويل بيتراجع يدويًا. لو عندك سؤال عن الدفع، كلّمنا.",
    role: "صاحب جوميكسو",
    hours: "مواعيد الرد",
  },

  /** WP4: WhatsApp buttons (shown only when the business WhatsApp link exists). */
  whatsapp: {
    sendProof: "ابعت صورة التحويل على واتساب",
    talk: "كلّمنا واتساب",
    help: "محتاج مساعدة؟ لو حوّلت والتفعيل اتأخر، ابعتلنا رقم الطلب.",
    support: "تواصل مع الدعم",
  },

  /** WP4: proof dropzone. */
  dropzone: {
    idle: "اسحب صورة التحويل هنا، أو اضغط واختارها",
    drag: "سيب الصورة هنا",
    types: "JPG أو PNG أو WebP · لحد 15 ميجا",
    change: "غيّر الصورة",
    chosen: "الصورة اللي اخترتها",
    sender: "الرقم اللي حوّلت منه",
    txRef: "رقم العملية",
    optional: "(اختياري)",
    errors: {
      missing: "اختار صورة التحويل الأول.",
      type: "الصورة لازم تكون JPG أو PNG أو WebP.",
      size: "الصورة أكبر من 15 ميجا. خد سكرين شوت بدل الصورة.",
    },
    uploadCta: "ارفع صورة التحويل",
    received: "استلمنا الصورة",
    versions: "الصور اللي رفعتها",
    version: (n: string) => `صورة رقم ${n}`,
    txRefLabel: "رقم العملية",
  },

  /** WP4: order page bits. */
  order: {
    transferDetails: "بيانات التحويل",
    transferDetailsBody: "لو لسه ما حوّلتش المبلغ كله، دي البيانات.",
    back: "رصيدك",
    expires: (when: string) => `الطلب صالح لحد ${when}`,
    approvedOn: (when: string) => `اتأكدنا من التحويل في ${when}`,
    seeBalance: "شوف رصيدك",
    newOrder: "اعمل طلب جديد",
    reupload: "ارفع صورة جديدة",
    cancelLink: "إلغاء الطلب",
    cancelTitle: "تلغي الطلب؟",
    cancelBody: "لو حوّلت الفلوس خلاص، ماتلغيش. ارفع صورة التحويل بدل كده.",
    cancelConfirm: "ألغي الطلب",
    cancelled: "الطلب اتلغى",
    noteTitle: "ملاحظة من المراجعة",
  },

  /** Phase 1: prefilled WhatsApp texts (a human reviews and sends them — nothing is sent automatically). */
  wa: {
    buyerProof: (reference: string, amount: string) => `أهلًا، حوّلت ${amount} على فودافون كاش لطلب رقم ${reference}. هبعت صورة التحويل هنا.`,
    unpaidFollowUp: (hi: string, reference: string, amount: string) =>
      `${hi}، معاك جوميكسو. طلبك رقم ${reference} (${amount}) لسه مستني التحويل. لو محتاج مساعدة في التحويل أو عندك سؤال، ابعتلي هنا.`,
    proofReceived: (hi: string, reference: string) => `${hi}، معاك جوميكسو. وصلتنا صورة التحويل لطلب رقم ${reference} وبنراجعها دلوقتي. هبلغك أول ما يتأكد.`,
    campaignReady: (hi: string, reference: string) => `${hi}، معاك جوميكسو. التحويل لطلب رقم ${reference} اتأكد وحملتك اشتغلت. تقدر تشوف العملاء من حسابك.`,
    hi: (firstName: string | null) => (firstName ? `أهلًا ${firstName}` : "أهلًا"),
    amount: (egp: string) => `${egp} جنيه`,
  },
  /** Phase 1: admin alert when a buyer uploads a payment proof. */
  adminAlert: {
    title: (reference: string, amount: string) => `إثبات تحويل جديد: ${reference} — ${amount}`,
    body: (name: string, version: number) => `${name} رفع صورة تحويل${version > 1 ? ` (محاولة رقم ${version})` : ""}. راجع المحفظة ووافق أو اطلب معلومة.`,
    flagged: (flags: string) => ` تنبيهات: ${flags}.`,
    cta: "راجع الطلب",
  },
  /** Phase 1: buyer reminder emails for an order still waiting for the transfer. */
  reminder: {
    title: (reference: string) => `طلبك ${reference} لسه مستني التحويل`,
    body2h: (amount: string, plan: string | null) =>
      `حفظنالك الطلب${plan ? ` لحملة ${plan}` : ""}. حوّل ${amount} على فودافون كاش وارفع صورة التحويل من صفحة الطلب، وإحنا نراجع ونفعّل.`,
    body24h: (amount: string, plan: string | null) =>
      `طلبك${plan ? ` لحملة ${plan}` : ""} لسه مفتوح. لو حوّلت ${amount} ارفع صورة التحويل، ولو محتاج مساعدة تواصل معانا من صفحة الطلب.`,
    cta: "افتح الطلب",
  },
  /** Email-only words: the chip over the title, the receipt labels and the button. */
  mail: {
    approved: "الدفع اتأكد",
    rejected: "التحويل ما اتأكدش",
    needsInfo: "مستنيين ردك",
    waiting: "مستني التحويل",
    planStep: "محتاج خطوة منك",
    review: "محتاج مراجعة",
    flagged: "عليه تنبيه",
    openOrder: "افتح الطلب",
    reply: "افتح الطلب ورد علينا",
    facts: { order: "رقم الطلب", amount: "المبلغ", item: "الباقة", credits: "رصيد اتضاف", campaign: "الحملة", customer: "العميل" },
  },
  openOrder: { AWAITING_TRANSFER: "طلب دفع مستني التحويل", PENDING_REVIEW: "طلب دفع تحت المراجعة", NEEDS_INFO: "طلب دفع محتاج معلومة" } as Record<string, string>,
} as const
