/**
 * ============================================================
 *  جوميكسو pricing — THE ONLY PLACE TO CHANGE PLANS AND PRICES
 * ============================================================
 * Edit this file and redeploy. Checkout, the pricing page, the homepage,
 * the dashboard and payment approval all read these plans.
 * Orders already created keep the price and quantities they were created with.
 *
 * Honesty rules (Egyptian Consumer Protection Law 181/2018 + payment reviewers):
 *  - `regularCompanies` is what the plan gives AFTER the offer. Never show it
 *    as a struck-through "was" quantity («بدل 500»): that quantity was never
 *    sold. Show the offer as a dated bonus (OFFER.bonusLine / OFFER.afterLine).
 *  - After OFFER.endsAt the offer disappears on its own and every plan shows
 *    its regular quantity.
 *  - Numbers like "+15,000 شركة" are shown from the LIVE database
 *    (see TRUST below), never typed in.
 */

import { BUSINESS, REFUND_TERMS } from "@/content/business"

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
export const CTA_NOTE = `مرة واحدة · من غير اشتراك · تقدر تسترد تمن اللي ما استخدمتوش خلال ${REFUND_TERMS.unusedRefundDays} يوم`

export const OFFER = {
  active: true,
  /** End of the offer (Cairo time is UTC+2/+3): after it, plans show their regular quantities. */
  endsAt: "2027-01-07T21:59:00Z",
  /** Names the real end date (Cairo time), e.g. «بنفس السعر لحد 7 يناير». */
  samePrice: () => `بنفس السعر لحد ${offerEndLabel()}`,
  /**
   * Honest offer framing (replaces the «بدل 500» strike-through): the extra clients are a dated bonus.
   * Pass formatted numbers. bonusLine(num(offer - regular)) → «منهم 500 زيادة لو طلبت لحد 7 يناير» (the extra is INSIDE the big number, never on top of it).
   */
  bonusLine: (extra: string) => `منهم ${extra} زيادة لو طلبت لحد ${offerEndLabel()}`,
  /** Small factual line under the number: what the plan gives once the offer ends. */
  afterLine: (regular: string) => `بعد ${offerEndLabel()} الباقة دي فيها ${regular} عميل`,
}

/** «7 يناير»: the offer end date in Cairo time, Western digits (same on server and client). */
export function offerEndLabel(): string {
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(new Date(OFFER.endsAt))
}

export const PLANS: Plan[] = [
  {
    key: "basic",
    name: "الباقة الأساسية",
    tagline: "تجرّب بيها حملة واحدة على نوع ومنطقة.",
    priceEgp: 399,
    regularCompanies: 200,
    offerCompanies: 300,
    aiPerCompany: true,
    deepResearchShare: 0,
    exportAllowed: true,
    library: "NONE",
    replacementGuarantee: false,
    prioritySupport: false,
    highlighted: false,
    features: ["الاسم والتليفون والموقع والعنوان، حسب المتاح", { text: "ملف Excel / CSV جاهز للشغل على طول، ومعاه رابط كل عميل على الخريطة", needs: "export" }, "لوحة تحكم جوميكسو لإدارة وتنظيم العملاء"],
    cta: { label: "ابدأ بـ{n} عميل", style: "secondary" },
  },
  {
    key: "growth",
    name: "باقة النمو",
    tagline: "أرخص سعر للعميل تقريبًا، ومعاها استبدال الأرقام اللي مش شغالة.",
    priceEgp: 799,
    regularCompanies: 500,
    offerCompanies: 1000,
    aiPerCompany: true,
    deepResearchShare: 0.1,
    exportAllowed: true,
    library: "NONE",
    replacementGuarantee: true,
    prioritySupport: false,
    highlighted: true,
    badge: "بننصح بيها",
    includes: "كل مميزات الباقة الأساسية، وكمان:",
    features: [
      "استبدال أي رقم يطلع مش شغال بعميل في رصيدك، بطلب من صفحة التواصل",
    ],
    cta: { label: "هات {n} عميل", style: "primary" },
  },
  {
    key: "scale",
    name: "باقة التوسع",
    tagline: "لو بتستهدف أكتر من مجال أو محافظة.",
    priceEgp: 1499,
    regularCompanies: 1000,
    offerCompanies: 2000,
    aiPerCompany: true,
    deepResearchShare: 0.1,
    exportAllowed: true,
    library: "NONE",
    replacementGuarantee: true,
    prioritySupport: true,
    highlighted: false,
    includes: "كل مميزات الباقات السابقة، وكمان:",
    features: [
      "رصيد يكفي تستهدف مناطق ومجالات مختلفة",
      "دعم فني بأولوية",
    ],
    cta: { label: "هات {n} عميل", style: "secondary" },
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
  body: "مش بيتخصم من رصيدك غير العملاء اللي بيوصلوك — المكرر، واللي مالوش بيانات تواصل أو ناقصه التليفون أو الموقع اللي طلبته، مش بيتحسب. واللي ماتستخدمش بيفضل في رصيدك ومش بينتهي.",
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
  points: ["كل تحويل بيتراجع يدويًا قبل التفعيل", "بياناتك محمية حسب قانون حماية البيانات 151 لسنة 2020", `دعم بالعربي على واتساب، ${BUSINESS.hours}`],
}

/**
 * Money-back badge. The number of days comes from REFUND_TERMS (content/business.ts) so the badge always matches the refund policy.
 * Policy (Dec 2026): within the window, the UNUSED part of a package is refunded pro rata at the package's own per-client price
 * (nothing used = full refund). Delivered clients are not refunded. Admins compute and pay it by hand (see /refund-policy).
 */
export const GUARANTEE = {
  title: (days: string) => `تقدر تسترد تمن الرصيد اللي ما استخدمتوش خلال أول ${days} يوم`,
  body: "لو حملتك جابت عملاء أقل من رصيدك أو غيّرت رأيك، اطلب الاسترجاع ونرجّعلك تمن الباقي بنفس سعر العميل في باقتك. والمكرر واللي مالوش بيانات تواصل مش بيتحسب أصلًا.",
}

/** Extra questions on /pricing (above the general FAQ). */
export const PLAN_FAQ = [
  {
    id: "refund",
    q: "لو حملتي جابت عملاء أقل من رصيدي؟",
    a: `الرصيد اللي ما اتستخدمش بيرجع لحسابك تلقائي ومالوش تاريخ انتهاء. ولو عايز فلوسه، اطلبها في أول ${REFUND_TERMS.unusedRefundDays} يوم من تفعيل الباقة، وبنرجّعلك تمن الرصيد الباقي بنفس سعر العميل في باقتك، والفلوس بترجع لنفس محفظة فودافون كاش.`,
  },
  {
    id: "replacement",
    q: "إزاي استبدال الأرقام اللي مش شغالة بيتم؟",
    a: "مع باقة النمو وباقة التوسع: لو رقم عميل اتسلملك طلع مش شغال، ابعتلنا من صفحة التواصل (موضوع «استبدال رقم مش شغال») اسم الحملة والعميل. بنراجعه، ولو طلع فعلًا مش شغال بنرجّعلك عميل في رصيدك.",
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
