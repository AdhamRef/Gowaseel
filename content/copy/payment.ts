/**
 * Manual Vodafone Cash payment UX (spec §11). Never claim confirmation before
 * admin approval; never promise an approval time.
 * Keys match PaymentOrderStatus in prisma/schema.prisma.
 */
export const PAYMENT = {
  /** Card/wallet (Paymob): the order turns paid only from the gateway's signed confirmation. */
  card: {
    waitingTitle: "بنأكد الدفع",
    waitingBody: "لو دفعت بالكارت أو المحفظة، الصفحة دي هتتحدث لوحدها أول ما بوابة الدفع تأكد العملية. لو لسه مادفعتش، كمّل الدفع من الزرار.",
    resume: "كمّل الدفع بالكارت",
  },
  headline: "فاضل خطوة وتبدأ حملتك.",
  steps: ["اختار الباقة", "حوّل المبلغ", "ارفع إثبات التحويل", "مراجعة وتفعيل"],
  summaryTitle: "ملخص الطلب",
  exactAmount: "حوّل المبلغ ده بالظبط",
  toNumber: "على رقم فودافون كاش",
  recipient: "اسم المستلم",
  reference: "رقم الطلب (اكتبه لو التحويل بيسمح بملاحظة)",
  copy: "انسخ",
  copied: "اتنسخ",
  proofTitle: "ارفع صورة التحويل",
  proofHint: "سكرين شوت لرسالة أو شاشة تأكيد التحويل. ورقم العملية لو موجود بيسرّع المراجعة.",
  submit: "ابعت إثبات التحويل",
  afterApproval: "بعد الموافقة هترجع لحملتك على طول.",
  status: {
    AWAITING_TRANSFER: { title: "مستنيين التحويل", body: "حوّل المبلغ وارفع صورة التحويل من الصفحة دي." },
    PENDING_REVIEW: { title: "بنراجع التحويل", body: "وصلنا طلب تأكيد الدفع. هنراجع التحويل، وبمجرد الموافقة هتظهر باقتك في حسابك وهنبلغك." },
    NEEDS_INFO: { title: "محتاجين معلومة إضافية", body: "فريق المراجعة محتاج توضيح بسيط — شوف الملاحظة تحت وارفع إثبات جديد." },
    APPROVED: { title: "باقتك اتفعلت", body: "الرصيد اتضاف لحسابك. كمّل حملتك من هنا." },
    REJECTED: { title: "التحويل متقبلش", body: "شوف السبب تحت. لو حصل لبس، تواصل معانا ومعاك رقم الطلب." },
    EXPIRED: { title: "الطلب انتهى", body: "عدّت مدة الطلب من غير تحويل. تقدر تعمل طلب جديد في أي وقت." },
    CANCELLED: { title: "الطلب اتلغى", body: "تقدر تعمل طلب جديد في أي وقت." },
  } as Record<string, { title: string; body: string }>,
  pendingBanner: "عندك طلب دفع تحت المراجعة",
  /** Approval notification when the order was bought from a campaign. */
  approvedNotification: (campaign: string) => `باقتك اتفعلت — كمّل حملة ${campaign}`,
  // Plan names already say «باقة …» / «الباقة …».
  approvedTitle: (pkg: string) => (/^(ال)?باقة/.test(pkg) ? `${pkg} اتفعلت` : `باقة ${pkg} اتفعلت`),
  approvedBody: (credits: number, ai: number, research: number, resume: boolean) =>
    `اتضاف لرصيدك ${credits} كريدت${ai ? `، و${ai} تحليل ورسالة` : ""}${research ? `، و${research} بحث متعمق` : ""}.${resume ? " حملتك محفوظة بكل اختياراتها — افتحها وابدأ." : " ابدأ حملة جديدة وقت ما تحب."}`,
  /** Order page / dashboard: the campaign the order belongs to. */
  forCampaign: (campaign: string) => `الطلب ده لحملة: ${campaign}`,
  resumeCta: "كمّل حملتك",
  newCampaignCta: "ابدأ حملة",
  approvedBanner: (campaign: string) => `باقتك اتفعلت — كمّل حملة ${campaign}`,
  approvedBannerBody: "حفظنالك كل اختياراتك. افتح الحملة، راجع التكلفة وابدأ.",
  noApprovalTime: "المراجعة يدوية — مش بنقدر نحدد ميعاد بالظبط، وهنبلغك أول ما تخلص.",
  proofNote: "رفع الصورة مش بيفعّل الطلب لوحده — بنتأكد من التحويل في المحفظة الأول.",
  openOrder: { AWAITING_TRANSFER: "طلب دفع مستني التحويل", PENDING_REVIEW: "طلب دفع تحت المراجعة", NEEDS_INFO: "طلب دفع محتاج معلومة" } as Record<string, string>,
} as const
