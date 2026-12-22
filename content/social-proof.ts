/**
 * ============================================================
 *  Social proof — REAL customers and partners only
 * ============================================================
 * The partners strip and the client-review section on the landing page
 * render ONLY when these lists have entries. Add someone only with their
 * written permission (keep it; `consent` records where it is). Never add
 * invented people, quotes, voices or logos — that is illegal advertising
 * under Egypt's Consumer Protection Law 181/2018 and breaks payment-provider
 * rules. tests/unit/social-proof.test.ts checks every file exists.
 *
 * Files go under /public:
 *   public/social-proof/partners/<name>.svg|png|webp      (logo, transparent background)
 *   public/social-proof/clients/<id>.webp                 (square photo, ~400×400)
 *   public/social-proof/clients/<id>.mp3|m4a              (short thank-you audio, < 1 MB)
 */

export interface Partner {
  /** Company name (also the logo's alt text). */
  name: string
  /** Path under /public, e.g. "/social-proof/partners/acme.svg". */
  logo: string
  /** Optional link to the partner's site. */
  href?: string
  /** Where the permission to show the logo is recorded, e.g. "email 2026-12-20". */
  consent: string
}

export interface Testimonial {
  /** Stable id, also the file stem, e.g. "ahmed-salah". */
  id: string
  name: string
  /** Job title, e.g. "مؤسس". */
  title: string
  /** Their company, shown after the title. */
  company?: string
  /** Square photo under /public, e.g. "/social-proof/clients/ahmed-salah.webp". */
  photo?: string
  /** Their words, exactly as they said or approved them (Arabic). */
  quote: string
  /** Optional thank-you audio: file under /public, and what is said in it (shown as text for accessibility). */
  audio?: { src: string; transcript: string }
  /** Where the permission to publish name/photo/quote/audio is recorded. */
  consent: string
  /** What they sell, e.g. «وكالة تسويق» (optional; shown as a small tag). */
  segment?: string
  /** Their city, e.g. «القاهرة». */
  city?: string
  /** The outcome in their words, as a number + label, e.g. { figure: "3", label: "عملاء جداد في أول شهر" }. Only what THEY reported. */
  result?: { figure: string; label: string }
  /** Their real campaign on Gomexo (from the dashboard): who they targeted and what arrived. */
  campaign?: { type: string; area: string; delivered: number; withPhonePct?: number }
  /** Shown large, as the case study at the top of the reviews. One at a time. */
  featured?: boolean
}

/** Partner logos (shown as a strip under the hero once there is at least one). */
export const PARTNERS: Partner[] = []

/**
 * Client reviews added by hand (e.g. a WhatsApp voice note you received).
 * Reviews customers leave in the app are approved in /admin/reviews and are
 * added to these automatically (server/reviews/public.ts).
 */
export const TESTIMONIALS: Testimonial[] = []

/**
 * The founder card in the landing trust band. Your name comes from
 * BUSINESS.ownerName (content/business.ts). The card shows only when
 * `enabled` is true AND ownerName is filled — so the promise in the quote is
 * yours to approve. Photo: square, under /public, e.g. "/social-proof/founder.webp".
 */
export const FOUNDER: { enabled: boolean; photo?: string; quote: string; audio?: { src: string; transcript: string } } = {
  enabled: true,
  photo: "/social-proof/founder.jpg",
  quote: "بنيت جوميكسو عشان توصل لعملاء جداد من غير تدوير. عندك سؤال؟ ابعتلي وهرد عليك بنفسي.",
}

/** Section copy. */
export const SOCIAL_PROOF_COPY = {
  partners: "بيشتغلوا مع جوميكسو",
  reviews: {
    eyebrow: "من عملاء جوميكسو",
    headline: "ناس بتبيع زيك. وده اللي حصل معاهم.",
    caseLabel: "قصة عميل",
    result: "النتيجة",
    campaign: "حملته على جوميكسو",
    delivered: "عميل وصله",
    withPhone: "معاهم تليفون",
    play: "شغّل الرسالة الصوتية",
    pause: "وقّف",
    transcript: "اقرا اللي اتقال",
    /** Only reviews left in the app by a paying customer carry this badge. */
    verified: "دفع واستلم حملته",
    stars: (n: number) => `${n} من 5`,
  },
  founder: { role: "صاحب جوميكسو", cta: "كلّمني واتساب", ctaContact: "كلّمني" },
  contact: { title: "كلّمنا مباشرة", whatsapp: "واتساب", email: "إيميل", hours: "مواعيد الرد" },
  preview: {
    tag: "نموذج",
    /** Under the reviews heading while only samples exist. */
    samplesNote: "نماذج توضيحية لحد ما ننشر آراء عملائنا الحقيقية.",
    banner: "وضع المعاينة: الآراء والشركاء والتواصل هنا بيانات تجريبية، ومش بتظهر لزوار الموقع.",
  },
}
