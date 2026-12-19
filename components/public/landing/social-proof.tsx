import { Quote } from "lucide-react"
import { PARTNERS, SOCIAL_PROOF_COPY as C, TESTIMONIALS, type Partner, type Testimonial } from "@/content/social-proof"
import { AudioNote } from "./audio-note"
import { MkHeading, MkSection } from "./ui"

function Logo({ p }: { p: Partner }) {
  const img = <img src={p.logo} alt={p.name} loading="lazy" className="h-8 w-auto max-w-[9rem] object-contain opacity-60 grayscale transition duration-300 hover:opacity-100 hover:grayscale-0 sm:h-10" />
  return p.href ? (
    <a href={p.href} target="_blank" rel="noopener noreferrer" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50">
      {img}
    </a>
  ) : (
    img
  )
}

/**
 * Partner logos under the hero (content/social-proof.ts). Renders nothing
 * until there is a real, permitted logo. Five or more scroll as a strip.
 */
export function Partners() {
  if (!PARTNERS.length) return null
  const scroll = PARTNERS.length >= 5
  return (
    <section aria-label={C.partners} className="border-y border-mk-line bg-white py-8">
      <p className="mb-6 text-center text-sm font-semibold text-mk-muted">{C.partners}</p>
      {scroll ? (
        <div className="gw-marquee-mask overflow-hidden">
          <ul className="gw-marquee flex w-max items-center gap-14 px-7" style={{ ["--marquee-s" as string]: `${PARTNERS.length * 5}s` }}>
            {[...PARTNERS, ...PARTNERS].map((p, i) => (
              <li key={`${p.name}-${i}`} aria-hidden={i >= PARTNERS.length || undefined}>
                <Logo p={p} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-12 gap-y-6 px-4">
          {PARTNERS.map((p) => (
            <li key={p.name}>
              <Logo p={p} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Avatar({ t }: { t: Testimonial }) {
  if (t.photo) return <img src={t.photo} alt={t.name} loading="lazy" className="h-14 w-14 shrink-0 rounded-full object-cover ring-4 ring-white shadow-md" />
  const initials = t.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
  return (
    <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mk-plum to-mk-pink text-lg font-bold text-white ring-4 ring-white shadow-md">
      {initials}
    </span>
  )
}

function ReviewCard({ t, i }: { t: Testimonial; i: number }) {
  return (
    <li data-reveal style={{ ["--reveal-i" as string]: i }} className="gw-hover-lift relative flex flex-col rounded-mk-card border border-mk-line bg-white p-6 shadow-mk-card sm:p-7">

      <figure className="flex flex-1 flex-col">
        <Quote aria-hidden className="mb-3 h-8 w-8 fill-mk-plum/15 text-mk-plum/40" />
        <blockquote className="flex-1 text-[1.0625rem] font-medium leading-8 text-mk-ink">«{t.quote}»</blockquote>
        {t.audio ? (
          <div className="mt-5 space-y-2">
            <AudioNote id={t.id} src={t.audio.src} label={`${C.reviews.play}: ${t.name}`} pauseLabel={C.reviews.pause} />
            <details className="text-sm text-mk-muted">
              <summary className="cursor-pointer font-semibold text-mk-pink-ink">{C.reviews.transcript}</summary>
              <p className="mt-1.5 leading-7">{t.audio.transcript}</p>
            </details>
          </div>
        ) : null}
        <figcaption className="mt-6 flex items-center gap-3 border-t border-mk-line pt-5">
          <Avatar t={t} />
          <span className="min-w-0">
            <span className="block font-bold text-mk-ink">{t.name}</span>
            <span className="block truncate text-sm text-mk-muted">
              {t.title}
              {t.company ? ` · ${t.company}` : ""}
            </span>
          </span>
        </figcaption>
      </figure>
    </li>
  )
}

/**
 * Client reviews with photo, name, title, quote and an optional thank-you
 * voice note (content/social-proof.ts). Renders nothing until there is a
 * real, permitted review.
 */
export function Testimonials() {
  if (!TESTIMONIALS.length) return null
  const cols = TESTIMONIALS.length === 1 ? "max-w-xl" : TESTIMONIALS.length === 2 ? "max-w-4xl md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"
  return (
    <MkSection id="reviews" labelledBy="reviews-title" tone="canvas" texture="dots">
      <div data-reveal>
        <MkHeading id="reviews-title" eyebrow={C.reviews.eyebrow} title={C.reviews.headline} lead={C.reviews.lead} />
      </div>
      <ul className={`mx-auto grid gap-5 ${cols}`}>
        {TESTIMONIALS.map((t, i) => (
          <ReviewCard key={t.id} t={t} i={i} />
        ))}
      </ul>
    </MkSection>
  )
}
