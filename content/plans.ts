/**
 * ============================================================
 *  جوميكسو pricing — THE ONLY PLACE TO CHANGE PLANS AND PRICES
 * ============================================================
 * Edit this file and redeploy. Checkout, the pricing page, the homepage,
 * the dashboard and payment approval all read these plans.
 * Orders already created keep the price and quantities they were created with.
 *
 * Honesty rules (Egyptian Consumer Protection Law 181/2018 + payment reviewers):
 *  - `regularCompanies` is what the plan gives AFTER the offer. «1000 بدل 500»
 *    is only true if the plan really goes back to 500 when the offer ends.
 *  - After OFFER.endsAt the offer disappears on its own and every plan shows
 *    its regular quantity.
 *  - Numbers like "+15,000 شركة" are shown from the LIVE database
 *    (see TRUST below), never typed in.
 */

export type LibraryAccess = "NONE" | "BASIC" | "FULL"

export interface Plan {
  /** Stable id stored on orders. Change it only for a genuinely new plan. */
  key: string
  name: string
  tagline: string
  priceEgp: number
  /** Companies after the offer ends. */
  regularCompanies: number
  /** Companies while OFFER is live (null = no offer on this plan). */
  offerCompanies: number | null
  /** One AI analysis + opener per company is included. */
  aiPerCompany: boolean
  /** Deep-research allowance as a share of companies (0.1 = 10%). */
  deepResearchShare: number
  exportAllowed: boolean
  library: LibraryAccess
  replacementGuarantee: boolean
  prioritySupport: boolean
  /** The elevated middle card. */
  highlighted: boolean
  /** Small pill on the highlighted card. */
  badge?: string
  /** Header above the feature list, e.g. «كل مميزات الباقة الأساسية، وكمان:». */
  includes?: string
  /**
   * The first feature line is built from the quantities; these follow it.
   * `{ text, needs: "export" }` lines show only while Excel export is live.
   */
  features: (string | { text: string; needs: "export" })[]
  /** Button text: short and action-first (2–3 words). {n} is replaced with the plan's current quantity if you use it. */
  /** `afterOffer`: label once the launch offer has ended (OFFER.endsAt). */
  cta: { label: string; afterOffer?: string; style: "primary" | "secondary" }
}

/** Launch offer. Set `active: false` (or let `endsAt` pass) to end it. */
/** Reassurance line under every button (the refund window itself is in GUARANTEE and /refund-policy). */
export const CTA_NOTE = "دفعة واحدة · من غير اشتراك · استرجاع كامل لو ما استخدمتش الرصيد"

export const OFFER = {
  active: true,
  /** End of the offer (Cairo time is UTC+2/+3): after it, plans show their regular quantities. */
  endsAt: "2027-01-07T21:59:00Z",
  /** After «1000 عميل بدل 500» on the first feature line: names the real end date (Cairo time). */
  samePrice: () => `بنفس السعر لحد ${offerEndLabel()}`,
}

/** «7 يناير»: the offer end date in Cairo time, Western digits (same on server and client). */
export function offerEndLabel(): string {
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(new Date(OFFER.endsAt))
}

export const PLANS: Plan[] = [
  {
    key: "basic",
    name: "الباقة الأساسية",
    tagline: "الانطلاقة المثالية لتجربة جوميكسو.",
    priceEgp: 399,
    regularCompanies: 200,
    offerCompanies: 500,
    aiPerCompany: true,
    deepResearchShare: 0.1,
    exportAllowed: true,
    library: "NONE",
    replacementGuarantee: false,
    prioritySupport: false,
    highlighted: false,
    features: ["الاسم والعنوان المتاح", { text: "ملف Excel / CSV جاهز للشغل على طول، ومعاه رابط كل عميل على الخريطة", needs: "export" }, "لوحة تحكم جوميكسو لإدارة وتنظيم العملاء"],
    cta: { label: "ابدأ دلوقتي", style: "secondary" },
  },
  {
    key: "growth",
    name: "باقة النمو",
    tagline: "الباقة اللي بننصح بيها لأفضل عائد من حملتك.",
    priceEgp: 799,
    regularCompanies: 500,
    offerCompanies: 1000,
    aiPerCompany: true,
    deepResearchShare: 0.1,
    exportAllowed: true,
    library: "BASIC",
    replacementGuarantee: true,
    prioritySupport: false,
    highlighted: true,
    badge: "بننصح بيها",
    includes: "كل مميزات الباقة الأساسية، وكمان:",
    features: [
      "وصول لمكتبة جوميكسو الحية: عملاء بيزيدوا مع كل حملة، تدوّر وتفلتر فيها (بيتفعّل لحسابك من فريقنا)",
      "استبدال أي رقم يطلع مش شغال بعميل في رصيدك، بطلب من صفحة التواصل",
    ],
    cta: { label: "احجز العرض", afterOffer: "اختار باقة النمو", style: "primary" },
  },
  {
    key: "scale",
    name: "باقة التوسع",
    tagline: "مصممة للي عايز يوصل لعملاء أكتر بسرعة.",
    priceEgp: 1499,
    regularCompanies: 1000,
    offerCompanies: 2000,
    aiPerCompany: true,
    deepResearchShare: 0.1,
    exportAllowed: true,
    library: "FULL",
    replacementGuarantee: true,
    prioritySupport: true,
    highlighted: false,
    includes: "كل مميزات الباقات السابقة، وكمان:",
    features: [
      "وصول كامل لمكتبة جوميكسو الحية بكل الفلاتر (بيتفعّل لحسابك من فريقنا)",
      "رصيد يكفي تستهدف مناطق و مجالات مختلفة",
      "دعم فني بأولوية",
    ],
    cta: { label: "ابدأ التوسع", style: "secondary" },
  },
]

/**
 * What the big number on each card means. Shown under the cards on every
 * surface — the plan quantity is a company BALANCE, not a promised count
 * (server/plans/launch.ts requests that many; only qualifying delivered
 * companies are charged; the rest stays in the balance — POLICY in content/copy/glossary.ts).
 */
export const BILLING_NOTE = {
  title: "الرقم ده رصيد عملاء بتستخدمه في حملتك.",
  body: "بتدفع بس على العملاء اللي بيوصلوك — المكرر، واللي مالوش بيانات تواصل أو ناقصه التليفون أو الموقع اللي طلبته، مش بيتحسب. واللي ماتستخدمش بيفضل في رصيدك ومش بينتهي.",
}

/** «ماذا تحصل في مكتبة جوميكسو الحية؟» strip under the cards. */
export const LIBRARY_STRIP = {
  title: "إيه اللي بتاخده في مكتبة جوميكسو الحية؟",
  items: [
    { icon: "search", title: "بحث وفلترة في أي وقت", body: "دوّر بنوع النشاط والمحافظة والمدينة، ولاقي فرص جديدة غير قايمتك الأساسية." },
    { icon: "growth", title: "مكتبة بتكبر كل يوم", body: "كل حملة على جوميكسو بتضيف عملاء جداد للمكتبة، فاختياراتك بتزيد مع الوقت." },
    { icon: "contacts", title: "خد العميل ببيانات التواصل", body: "اختار العملاء اللي يناسبوك، ويتضافوا لحسابك ببيانات التواصل المتاحة وتصدّرها Excel." },
  ],
}

/**
 * Trust bar. Every number here is LIVE (computed on the server) and shown only
 * once it passes its threshold — no invented counts.
 * `logos`: add REAL customer logos only, with their permission (path under /public).
 */
export const TRUST = {
  minDatabaseShown: 1000,
  minCustomersShown: 20,
  customersLine: (n: string) => `بيثق فينا +${n} عميل`,
  databaseLine: (n: string) => `+${n} عميل محتمل في قاعدة البيانات`,
  logos: [] as { src: string; alt: string }[],
  points: ["دفع آمن بمراجعة يدوية لكل تحويل", "بياناتك محمية حسب قانون حماية البيانات 151 لسنة 2020", "دعم بالعربي من فريق مصري"],
}

/** Money-back badge. The number of days comes from REFUND_TERMS (content/business.ts) so the badge always matches the refund policy. */
export const GUARANTEE = {
  title: (days: string) => `استرجاع كامل في أول ${days} يوم`,
  body: "لو ما استخدمتش أي رصيد من باقتك، فلوسك بترجعلك كاملة. التفاصيل في سياسة الاسترجاع.",
}

/** Extra questions on /pricing (above the general FAQ). */
export const PLAN_FAQ = [
  {
    id: "library",
    q: "إيه هي مكتبة جوميكسو الحية؟",
    a: "مكتبة عملاء بتتجمع وبتكبر مع كل حملة على جوميكسو. مع باقة النمو بتدوّر فيها بالاسم والنوع والمحافظة، ومع باقة التوسع بتاخد كل الفلاتر. أي عميل تاخده من المكتبة بيتضاف لحسابك ببيانات التواصل المتاحة.",
  },
  {
    id: "replacement",
    q: "إزاي استبدال الأرقام اللي مش شغالة بيتم؟",
    a: "لو رقم عميل اتسلملك طلع مش شغال، ابعتلنا من صفحة التواصل (موضوع «استبدال رقم مش شغال») اسم الحملة والعميل. بنراجعه، ولو طلع فعلًا مش شغال بنرجّعلك عميل في رصيدك.",
  },
  {
    id: "offer",
    q: "إيه اللي بيحصل لما العرض يخلص؟",
    a: "اللي اشترى قبل نهاية العرض بياخد كمية العرض كاملة، والرصيد مالوش تاريخ انتهاء. بعد نهاية العرض الباقات بترجع لكميتها العادية بنفس السعر.",
  },
]

// ------------------------------------------------------------------
// Derived values (no need to edit below this line)
// ------------------------------------------------------------------

export function offerLive(now = new Date()): boolean {
  return OFFER.active && new Date(OFFER.endsAt).getTime() > now.getTime()
}

/** Companies the plan gives right now. */
export function planCompanies(p: Plan, now = new Date()): number {
  return p.offerCompanies != null && offerLive(now) ? p.offerCompanies : p.regularCompanies
}

export function getPlan(key: string): Plan | undefined {
  return PLANS.find((p) => p.key === key)
}
