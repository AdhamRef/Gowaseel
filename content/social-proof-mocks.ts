import type { Partner, Testimonial } from "./social-proof"

/**
 * ============================================================
 *  SAMPLES — shown until real entries exist (server/public/social-proof.ts)
 * ============================================================
 * Owner decision (Dec 21 2026): the page shows sample reviews, partner slots
 * and a founder card to every visitor, each clearly tagged «نموذج», so the
 * page looks complete. They never carry a purchase badge, invented personal
 * names or real company logos. Sample CONTACT details (fake phone/email) only
 * render in preview mode, never to visitors.
 *
 * Replace them with real entries: reviews come from /admin/reviews (or
 * TESTIMONIALS in content/social-proof.ts), partners from PARTNERS, the
 * founder from FOUNDER + BUSINESS.ownerName, contact details from BUSINESS.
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
    id: "mock-1",
    name: "صاحب نشاط",
    title: "القاهرة",
    quote: "كنت بقضي ساعات أدوّر وأنسخ أرقام. دلوقتي بحدد النشاط والمنطقة والعملاء بيوصلوا في حملة واحدة منظمة.",
    audio: { src: "/social-proof/_mock/voice.wav", transcript: "ده مكان نص الرسالة الصوتية بعد ما العميل يسجلها." },
    consent: "placeholder",
    rating: 5,
    verified: true,
  },
  {
    id: "mock-2",
    name: "مدير مبيعات",
    title: "الجيزة",
    quote: "أكتر حاجة عجبتني إن المكرر مش بيتحسب، وكل عميل معاه مصدره. بقيت أبدأ الكلام وأنا عارف أنا بكلم مين.",
    consent: "placeholder",
    rating: 5,
    verified: true,
  },
  {
    id: "mock-3",
    name: "مسؤول تطوير أعمال",
    title: "الإسكندرية",
    quote: "دفعت مرة واحدة والرصيد لسه معايا. بستخدمه كل ما أبدأ في منطقة جديدة.",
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
