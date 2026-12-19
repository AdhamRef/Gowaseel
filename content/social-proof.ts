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
}

/** Partner logos (shown as a strip under the hero once there is at least one). */
export const PARTNERS: Partner[] = []

/** Client reviews (shown before pricing once there is at least one). */
export const TESTIMONIALS: Testimonial[] = []

/** Section copy. */
export const SOCIAL_PROOF_COPY = {
  partners: "شركات بتشتغل معانا",
  reviews: {
    eyebrow: "من عملاء جوميكسو",
    headline: "اسمع منهم بنفسك.",
    lead: "كلام عملاء حقيقيين، بأصواتهم وبإذنهم.",
    play: "شغّل الرسالة الصوتية",
    pause: "وقّف",
    transcript: "اقرا اللي اتقال",
  },
}
