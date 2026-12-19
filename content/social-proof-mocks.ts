import type { Partner, Testimonial } from "./social-proof"

/**
 * ============================================================
 *  PLACEHOLDERS — preview mode only (lib/public/proof-preview.ts)
 * ============================================================
 * These show how the founder card, reviews, partner strip and contact strip
 * will look. They render ONLY in local development, on Vercel preview builds
 * or with ?proof=preview, each with a «تجريبي» tag and a page banner. They are
 * never shown to normal visitors of the live site.
 *
 * Replace them with real entries: reviews come from /admin/reviews (or
 * TESTIMONIALS in content/social-proof.ts), partners from PARTNERS, the
 * founder from FOUNDER + BUSINESS.ownerName, contact details from BUSINESS.
 */

export const MOCK_FOUNDER = {
  name: "اسمك هنا",
  photo: undefined as string | undefined,
}

export const MOCK_CONTACT = {
  whatsapp: "+20 10 0000 0000",
  email: "support@example.com",
  city: "القاهرة",
}

export const MOCK_REVIEWS: (Testimonial & { rating: number; verified: boolean })[] = [
  {
    id: "mock-1",
    name: "اسم العميل",
    title: "صاحب وكالة تسويق",
    quote: "كنت بقضي ساعات أدوّر وأنسخ أرقام. دلوقتي بحدد النشاط والمنطقة والعملاء بيوصلوا في حملة واحدة منظمة.",
    audio: { src: "/social-proof/_mock/voice.wav", transcript: "ده مكان نص الرسالة الصوتية بعد ما العميل يسجلها." },
    consent: "placeholder",
    rating: 5,
    verified: true,
  },
  {
    id: "mock-2",
    name: "اسم العميل",
    title: "مدير مبيعات",
    company: "اسم النشاط",
    quote: "أكتر حاجة عجبتني إن المكرر مش بيتحسب، وكل عميل معاه مصدره. بقيت أبدأ الكلام وأنا عارف أنا بكلم مين.",
    consent: "placeholder",
    rating: 5,
    verified: true,
  },
  {
    id: "mock-3",
    name: "اسم العميل",
    title: "مورد وموزع",
    quote: "دفعت مرة واحدة والرصيد لسه معايا. بستخدمه كل ما أفتح منطقة توزيع جديدة.",
    consent: "placeholder",
    rating: 4,
    verified: true,
  },
]

export const MOCK_PARTNERS: Partner[] = [1, 2, 3, 4].map((n) => ({
  name: `شعار شريك ${n}`,
  logo: `/social-proof/_mock/partner-${n}.svg`,
  consent: "placeholder",
}))
