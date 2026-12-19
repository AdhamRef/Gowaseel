import { BadgeCheck, Clock, Mail, MapPin, MessageCircle, Quote, Star, UserRound } from "lucide-react"
import { SOCIAL_PROOF_COPY as C, type Partner } from "@/content/social-proof"
import type { ContactView, FounderView } from "@/server/public/social-proof"
import type { ReviewView } from "@/server/reviews/public"
import { cn } from "@/lib/utils"
import { AudioNote } from "./audio-note"

/** Label on every placeholder (preview mode only). */
export function MockTag({ className }: { className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[0.6875rem] font-bold text-amber-900", className)}>{C.preview.tag}</span>
}

/** Top-of-page notice while preview placeholders are on screen. */
export function PreviewBanner() {
  return (
    <div role="note" className="bg-amber-100 px-4 py-2 text-center text-sm font-bold text-amber-900">
      {C.preview.banner}
    </div>
  )
}


function Avatar({ name, photo, size = "md" }: { name: string; photo?: string; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "h-16 w-16 text-xl" : "h-12 w-12 text-base"
  if (photo) return <img src={photo} alt={name} loading="lazy" className={cn("shrink-0 rounded-full object-cover shadow-md ring-2 ring-white/80", cls)} />
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mk-plum to-mk-pink font-bold text-white shadow-md ring-2 ring-white/80", cls)}>
      <UserRound className={size === "lg" ? "h-8 w-8" : "h-6 w-6"} strokeWidth={1.75} />
    </span>
  )
}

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
 * Partner logos under the numbers band. Renders nothing without a real,
 * permitted logo (or placeholders in preview mode). Five or more scroll.
 */
export function Partners({ items }: { items: (Partner & { mock?: boolean })[] }) {
  if (!items.length) return null
  const scroll = items.length >= 5
  const mock = items.some((p) => p.mock)
  return (
    <section aria-label={C.partners} className="bg-mk-canvas pb-2 pt-10 sm:pt-12">
      <p className="mb-6 flex items-center justify-center gap-2 text-center text-sm font-semibold text-mk-muted">
        {C.partners} {mock ? <MockTag /> : null}
      </p>
      {scroll ? (
        <div className="gw-marquee-mask overflow-hidden">
          <ul className="gw-marquee flex w-max items-center gap-14 px-7" style={{ ["--marquee-s" as string]: `${items.length * 5}s` }}>
            {[...items, ...items].map((p, i) => (
              <li key={`${p.name}-${i}`} aria-hidden={i >= items.length || undefined}>
                <Logo p={p} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-12 gap-y-6 px-4">
          {items.map((p) => (
            <li key={p.name}>
              <Logo p={p} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Stars({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-0.5 text-amber-400", className)}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={cn("h-4 w-4", i < n ? "fill-current" : "opacity-25")} aria-hidden />
      ))}
      <span className="sr-only">{C.reviews.stars(n)}</span>
    </span>
  )
}

/** The founder: a real person behind the product, reachable directly. */
export function FounderCard({ f }: { f: FounderView }) {
  return (
    <figure data-reveal className="relative h-full rounded-[1.75rem] bg-gradient-to-b from-white/20 to-white/[0.04] p-px">
      <div className="flex h-full flex-col rounded-[calc(1.75rem-1px)] bg-[#0d1b45] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <Quote aria-hidden className="h-9 w-9 fill-mk-pink/20 text-mk-pink/60" />
          {f.mock ? <MockTag /> : null}
        </div>
        <blockquote className="mt-4 flex-1 text-lg font-bold leading-9 text-white sm:text-xl sm:leading-10">«{f.quote}»</blockquote>
        {f.audio ? (
          <div className="mt-5">
            <AudioNote id="founder" src={f.audio.src} label={`${C.reviews.play}: ${f.name}`} pauseLabel={C.reviews.pause} />
          </div>
        ) : null}
        <figcaption className="mt-7 flex flex-wrap items-center gap-4 border-t border-white/10 pt-6">
          <Avatar name={f.name} photo={f.photo} size="lg" />
          <span className="min-w-0">
            <span className="block text-base font-bold text-white">{f.name}</span>
            <span className="block text-sm text-white/60">{C.founder.role}</span>
          </span>
          <a
            href={f.href}
            {...(f.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            data-cta="founder"
            className="ms-auto inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-mk-ink transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <MessageCircle className="h-4 w-4" aria-hidden /> {C.founder.cta}
          </a>
        </figcaption>
      </div>
    </figure>
  )
}

/** Direct ways to reach a person (WhatsApp, email, hours). Empty fields are hidden. */
export function ContactCard({ c }: { c: ContactView }) {
  const rows = [
    c.whatsapp ? { icon: MessageCircle, label: C.contact.whatsapp, value: c.whatsapp.label, href: c.whatsapp.href, ltr: true } : null,
    c.email ? { icon: Mail, label: C.contact.email, value: c.email.label, href: c.email.href, ltr: true } : null,
    c.hours ? { icon: Clock, label: C.contact.hours, value: c.hours, href: null, ltr: false } : null,
    c.city ? { icon: MapPin, label: null, value: c.city, href: null, ltr: false } : null,
  ].filter((r): r is NonNullable<typeof r> => !!r)
  return (
    <div data-reveal style={{ ["--reveal-i" as string]: 1 }} className="h-full rounded-[1.75rem] bg-white/[0.06] p-6 ring-1 ring-inset ring-white/15 sm:p-8">
      <p className="flex items-center justify-between gap-2 text-lg font-bold text-white">
        {C.contact.title} {c.mock ? <MockTag /> : null}
      </p>
      <ul className="mt-5 space-y-4">
        {rows.map(({ icon: Icon, label, value, href, ltr }) => (
          <li key={value} className="flex items-start gap-3">
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-mk-pink">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 pt-0.5">
              {label ? <span className="block text-xs text-white/55">{label}</span> : null}
              {href ? (
                <a
                  href={href}
                  {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  dir={ltr ? "ltr" : undefined}
                  className="block truncate text-[0.9375rem] font-semibold text-white underline-offset-4 hover:underline"
                >
                  {value}
                </a>
              ) : (
                <span className="block text-[0.9375rem] font-semibold leading-7 text-white">{value}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReviewCard({ t, i }: { t: ReviewView; i: number }) {
  return (
    <li data-reveal style={{ ["--reveal-i" as string]: i }} className="gw-hover-lift flex flex-col rounded-[1.5rem] bg-white p-6 text-start shadow-[0_30px_60px_-35px_rgba(0,0,0,0.6)] sm:p-7">
      <figure className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {t.rating ? <Stars n={t.rating} /> : null}
          {t.verified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[0.6875rem] font-bold text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> {C.reviews.verified}
            </span>
          ) : null}
          {t.mock ? <MockTag className="ms-auto" /> : null}
        </div>
        <blockquote className="mt-4 flex-1 text-[1.0625rem] font-medium leading-8 text-mk-ink">«{t.quote}»</blockquote>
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
          <Avatar name={t.name} photo={t.photo} />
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
 * Reviews with stars, a «bought a package» badge (left in the app by a paying
 * customer), the quote, an optional voice note with its text, and the person.
 * Renders nothing without real reviews (or placeholders in preview mode).
 * No average rating: it would be built only from approved reviews.
 */
export function Testimonials({ items }: { items: ReviewView[] }) {
  if (!items.length) return null
  const cols = items.length === 1 ? "max-w-xl" : items.length === 2 ? "max-w-4xl md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"
  return (
    <div id="reviews" className="mt-16 scroll-mt-24 sm:mt-20">
      <div data-reveal className="mb-8 text-center">
        <p className="text-sm font-bold text-[#8fb0ff]">{C.reviews.eyebrow}</p>
        <h3 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">{C.reviews.headline}</h3>
      </div>
      <ul className={cn("mx-auto grid gap-5", cols)}>
        {items.map((t, i) => (
          <ReviewCard key={t.id} t={t} i={i} />
        ))}
      </ul>
    </div>
  )
}
