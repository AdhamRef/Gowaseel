import type { Partner, Testimonial } from "./social-proof"

/**
 * ============================================================
 *  SAMPLES — design placeholders, PREVIEW ONLY
 * ============================================================
 * Owner request (Dec 21 2026, landing v6): rich dummy reviews, partners and a
 * founder so the redesigned proof section can be judged and replaced later.
 *
 * They render ONLY in preview mode (local dev, Vercel preview deployments, or
 * `?proof=preview` — lib/public/proof-preview.ts), always tagged «نموذج» under a
 * preview banner. Normal visitors of the live site never see them: invented
 * customers, results or logos shown as real would be false advertising
 * (Consumer Protection Law 181/2018) and break payment-provider rules.
 * Live visitors see no proof section at all until real reviews exist
 * (founder + promises) until real entries exist.
 *
 * Replace them with real entries: reviews come from /admin/reviews (or
 * TESTIMONIALS in content/social-proof.ts), partners from PARTNERS, the
 * founder from FOUNDER + BUSINESS.ownerName, contact details from BUSINESS.
 * Every field used here exists on the real types, so a real entry looks the same.
 */

export const MOCK_FOUNDER = {
  name: "مؤسس جوميكسو",
  photo: undefined as string | undefined,
}

export const MOCK_CONTACT = {
  whatsapp: "+20 10 0000 0000",
  email: "support@example.com",
  city: "القاهرة",
}

export const MOCK_REVIEWS: (Testimonial & { rating: number; verified: boolean })[] = [
  {
    id: "mock-case",
    name: "كريم س.",
    title: "مؤسس",
    company: "وكالة تسويق رقمي",
    segment: "وكالة تسويق",
    city: "القاهرة",
    quote: "كنت بقضي يومين في الأسبوع أدوّر على عيادات وأنسخ أرقام. أول حملة جابتلي قايمة كاملة مرتّبة، وبقيت أبدأ يومي بالتليفون مش بالتدوير.",
    result: { figure: "4", label: "عملاء جداد في أول شهر" },
    campaign: { type: "عيادات أسنان", area: "مدينة نصر ومصر الجديدة", delivered: 312, withPhonePct: 91 },
    consent: "placeholder",
    rating: 5,
    verified: true,
    featured: true,
  },
  {
    id: "mock-2",
    name: "نهى ع.",
    title: "مديرة مبيعات",
    company: "شركة برمجيات",
    segment: "برمجيات",
    city: "الجيزة",
    quote: "أكتر حاجة عجبتني إن المكرر مش بيتحسب، وكل عميل معاه مصدره. بقيت أبدأ الكلام وأنا عارفة أنا بكلم مين.",
    result: { figure: "3", label: "اجتماعات في أول أسبوع" },
    campaign: { type: "مدارس خاصة", area: "الشيخ زايد", delivered: 148 },
    audio: { src: "/social-proof/_mock/voice.wav", transcript: "ده مكان نص الرسالة الصوتية بعد ما العميل يسجلها." },
    consent: "placeholder",
    rating: 5,
    verified: true,
  },
  {
    id: "mock-3",
    name: "مصطفى ح.",
    title: "صاحب",
    company: "شركة كاميرات مراقبة",
    segment: "كاميرات مراقبة",
    city: "الإسكندرية",
    quote: "حددت المخازن والمصانع في منطقتي ولقيتهم في قايمة واحدة. دفعت مرة واحدة والرصيد لسه معايا للحملة الجاية.",
    result: { figure: "2", label: "تعاقدات جديدة" },
    campaign: { type: "مخازن ومصانع", area: "برج العرب", delivered: 96 },
    consent: "placeholder",
    rating: 5,
    verified: true,
  },
  {
    id: "mock-4",
    name: "يوسف م.",
    title: "مدير تطوير أعمال",
    company: "موزع مستلزمات طبية",
    segment: "موردين",
    city: "المنصورة",
    quote: "كنت بشتري شيتات من الجروبات ونصها أرقام مقفولة. هنا بختار الصيدليات في المنطقة وبتوصلني بتاريخها.",
    campaign: { type: "صيدليات", area: "المنصورة", delivered: 204 },
    consent: "placeholder",
    rating: 4,
    verified: true,
  },
  {
    id: "mock-5",
    name: "سلمى ر.",
    title: "مصممة مستقلة",
    segment: "فريلانسر",
    city: "القاهرة",
    quote: "كفريلانسر مكنش عندي وقت أدوّر. دلوقتي كل أسبوع بكلّم كام كافيه جديد ومعايا بورتفوليو جاهز.",
    result: { figure: "6", label: "مشاريع لوجو ومنيو" },
    consent: "placeholder",
    rating: 5,
    verified: true,
  },
]

/** Placeholder marks (fictional names, files in public/social-proof/_mock/). */
export const MOCK_PARTNERS: Partner[] = ["nokta", "rabt", "masar", "bayan", "wasla", "sanad"].map((n, i) => ({
  name: `شعار شريك ${i + 1}`,
  logo: `/social-proof/_mock/partner-${n}.svg`,
  consent: "placeholder",
}))
