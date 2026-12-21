import type { ComponentType, ReactNode } from "react"
import { BadgeCheck, Clock, Mail, MapPin, MessageCircle, Quote, Star, UserRound } from "lucide-react"
import { SOCIAL_PROOF_COPY as C, type Partner } from "@/content/social-proof"
import type { ContactView, FounderView } from "@/server/public/social-proof"
import type { ReviewView } from "@/server/reviews/public"
import { cn } from "@/lib/utils"
import { AudioNote } from "./audio-note"
import { BTN_SECONDARY } from "./ui"

/** Label on every sample (shown until real entries exist). */
export function MockTag({ className }: { className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[0.6875rem] font-bold text-amber-200", className)}>{C.preview.tag}</span>
}

/** Top-of-page notice while preview placeholders are on screen. */
export function PreviewBanner() {
  return (
    <div role="note" className="bg-amber-500/15 px-4 py-2 text-center text-sm font-bold text-amber-200">
      {C.preview.banner}
    </div>
  )
}

function Avatar({ name, photo, size = "md" }: { name: string; photo?: string; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "h-16 w-16 text-xl" : "h-12 w-12 text-base"
  if (photo) return <img src={photo} alt={name} loading="lazy" className={cn("shrink-0 rounded-full object-cover shadow-sm ring-1 ring-mk-line", cls)} />
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-mk-plum to-mk-pink font-bold text-white shadow-sm ring-1 ring-mk-line", cls)}>
      <UserRound className={size === "lg" ? "h-8 w-8" : "h-6 w-6"} strokeWidth={1.75} />
    </span>
  )
}

function Logo({ p }: { p: Partner }) {
  const img = <img src={p.logo} alt={p.name} loading="lazy" className="h-8 w-auto max-w-[9rem] object-contain opacity-55 brightness-0 invert transition duration-300 hover:opacity-90 sm:h-10" />
  return p.href ? (
    <a href={p.href} target="_blank" rel="noopener noreferrer" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mk-pink/50">
      {img}
    </a>
  ) : (
    img
  )
}

/**
 * Partner logos under the numbers rail, shown as white marks on the dark page.
 * Real, permitted logos win; until then labelled sample slots. Five or more scroll.
 */
export function Partners({ items }: { items: (Partner & { mock?: boolean })[] }) {
  if (!items.length) return null
  const scroll = items.length >= 5
  const mock = items.some((p) => p.mock)
  return (
    <section aria-label={C.partners} className="pb-2 pt-14">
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
  const wa = f.href.includes("wa.me")
  return (
    <figure data-reveal className="relative h-full rounded-[1.75rem] bg-gradient-to-br from-mk-plum/30 via-mk-line to-mk-pink/30 p-px shadow-mk-card">
      <div className="flex h-full flex-col rounded-[calc(1.75rem-1px)] bg-card p-6 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <Quote aria-hidden className="h-9 w-9 fill-mk-plum/10 text-mk-plum/40" />
          {f.mock ? <MockTag /> : null}
        </div>
        <blockquote className="mt-4 flex-1 text-lg font-bold leading-9 text-mk-ink sm:text-xl sm:leading-10">«{f.quote}»</blockquote>
        {f.audio ? (
          <div className="mt-5">
            <AudioNote id="founder" src={f.audio.src} label={`${C.reviews.play}: ${f.name}`} pauseLabel={C.reviews.pause} />
          </div>
        ) : null}
        <figcaption className="mt-7 flex flex-wrap items-center gap-4 border-t border-mk-line pt-6">
          <Avatar name={f.name} photo={f.photo} size="lg" />
          <span className="min-w-0">
            <span className="block text-base font-bold text-mk-ink">{f.name}</span>
            {f.mock ? null : <span className="block text-sm text-mk-muted">{C.founder.role}</span>}
          </span>
          <a
            href={f.href}
            {...(f.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            data-cta="founder"
            className={cn(BTN_SECONDARY, "ms-auto h-11 px-5 text-sm")}
          >
            <MessageCircle className={cn("h-4 w-4", wa && "text-[#6CD3C3]")} aria-hidden /> {C.founder.cta}
          </a>
        </figcaption>
      </div>
    </figure>
  )
}

type ContactRow = { icon: ComponentType<{ className?: string }>; label: string | null; value: string; href: string | null; ltr: boolean; wa?: boolean }

/** Direct ways to reach a person (WhatsApp, email, hours). Empty fields are hidden. */
export function ContactCard({ c }: { c: ContactView }) {
  const all: (ContactRow | null)[] = [
    c.whatsapp ? { icon: MessageCircle, label: C.contact.whatsapp, value: c.whatsapp.label, href: c.whatsapp.href, ltr: true, wa: true } : null,
    c.email ? { icon: Mail, label: C.contact.email, value: c.email.label, href: c.email.href, ltr: true } : null,
    c.hours ? { icon: Clock, label: C.contact.hours, value: c.hours, href: null, ltr: false } : null,
    c.city ? { icon: MapPin, label: null, value: c.city, href: null, ltr: false } : null,
  ]
  const rows = all.filter((r): r is ContactRow => !!r)
  return (
    <div data-reveal style={{ ["--reveal-i" as string]: 1 }} className="h-full rounded-[1.75rem] bg-mk-canvas p-6 ring-1 ring-inset ring-mk-line sm:p-8">
      <p className="flex items-center justify-between gap-2 text-lg font-bold text-mk-ink">
        {C.contact.title} {c.mock ? <MockTag /> : null}
      </p>
      <ul className="mt-5 space-y-3">
        {rows.map(({ icon: Icon, label, value, href, ltr, wa }) => {
          const inner: ReactNode = (
            <>
              <span
                aria-hidden
                className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", wa ? "bg-[#25D366]/15 text-[#6CD3C3] ring-[#243F2A]/25" : "bg-card text-mk-plum ring-mk-line")}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                {label ? <span className="block text-xs text-mk-muted">{label}</span> : null}
                <span dir={ltr ? "ltr" : undefined} className={cn("block text-[0.9375rem] font-semibold leading-7 text-mk-ink", ltr && "truncate")}>
                  {value}
                </span>
              </span>
            </>
          )
          return (
            <li key={value}>
              {href ? (
                <a
                  href={href}
                  {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="flex min-h-12 items-center gap-3 rounded-[0.875rem] bg-card px-3 py-2 ring-1 ring-mk-line transition hover:ring-mk-plum/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta/50"
                >
                  {inner}
                </a>
              ) : (
                <div className="flex items-center gap-3 px-3 py-2">{inner}</div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function ReviewCard({ t, snap }: { t: ReviewView; snap: boolean }) {
  return (
    <li className={cn("gw-hover-lift flex flex-col rounded-[1.5rem] bg-card p-6 text-start shadow-mk-card ring-1 ring-mk-line sm:p-7", snap && "w-[85%] shrink-0 snap-start md:w-auto")}>
      <figure className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {t.rating ? <Stars n={t.rating} /> : null}
          {t.verified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[0.6875rem] font-bold text-emerald-300">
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
 * Real reviews win; until then labelled samples (no badge) with a note.
 * No average rating: it would be built only from approved reviews.
 * Two or more swipe sideways on phones and sit in a grid from md.
 */
export function Testimonials({ items }: { items: ReviewView[] }) {
  if (!items.length) return null
  const snap = items.length > 1
  const cols = items.length === 1 ? "max-w-xl" : items.length === 2 ? "md:max-w-4xl md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"
  return (
    <div id="reviews" className="mt-16 scroll-mt-24 sm:mt-20">
      <div data-reveal className="mb-8 text-center">
        <p className="text-sm font-bold text-mk-plum">{C.reviews.eyebrow}</p>
        <h3 id="reviews-title" className="mt-2 text-2xl font-extrabold text-mk-ink sm:text-3xl">{C.reviews.headline}</h3>
        {items.some((t) => t.mock) ? <p className="mt-3 text-sm text-mk-muted">{C.preview.samplesNote}</p> : null}
      </div>
      <ul
        data-reveal
        {...(snap ? { tabIndex: 0, "aria-labelledby": "reviews-title" } : {})}
        className={cn(
          snap ? "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 md:mx-auto md:grid md:gap-5 md:overflow-visible md:px-0 md:pb-0" : "mx-auto grid gap-5",
          cols,
        )}
      >
        {items.map((t) => (
          <ReviewCard key={t.id} t={t} snap={snap} />
        ))}
      </ul>
    </div>
  )
}
