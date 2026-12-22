import type { ComponentType, ReactNode } from "react"
import { BadgeCheck, Clock, Mail, MapPin, MessageCircle, Phone, Star, Target } from "lucide-react"
import { SOCIAL_PROOF_COPY as C, type Partner } from "@/content/social-proof"
import type { ContactView, FounderView, SocialProof } from "@/server/public/social-proof"
import type { ReviewView } from "@/server/reviews/public"
import { cn } from "@/components/public/cn"
import { AudioNote } from "./audio-note"
import { BTN_SECONDARY, CARD, MkHeading, MkSection } from "./ui"

/** Label on every sample (preview mode only). */
export function MockTag({ className }: { className?: string }) {
  return <span className={cn("inline-flex h-6 items-center rounded-full bg-warning-soft px-2 text-xs font-semibold text-warning-ink ring-1 ring-inset ring-warning/30", className)}>{C.preview.tag}</span>
}

/** Top-of-page notice while preview samples are on screen. */
export function PreviewBanner() {
  return (
    <div role="note" className="bg-warning-soft px-4 py-2 text-center text-sm font-semibold text-warning-ink">
      {C.preview.banner}
    </div>
  )
}

/** Photo, or a calm monogram (first letter) — never a stock face. */
function Avatar({ name, photo, size = "md" }: { name: string; photo?: string; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "size-16 text-2xl" : size === "sm" ? "size-10 text-sm" : "size-12 text-base"
  if (photo) return <img src={photo} alt={name} loading="lazy" className={cn("shrink-0 rounded-full object-cover ring-1 ring-border", cls)} />
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-accent font-display font-bold text-accent-foreground", cls)}>
      {name.trim().charAt(0)}
    </span>
  )
}

function Person({ t, size = "md" }: { t: Pick<ReviewView, "name" | "title" | "company" | "photo" | "city">; size?: "sm" | "md" | "lg" }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={t.name} photo={t.photo} size={size} />
      <span className="min-w-0">
        <span className="block font-semibold text-foreground">{t.name}</span>
        <span className="block text-meta leading-snug text-muted-foreground">{[t.title, t.company, t.city].filter(Boolean).join(" · ")}</span>
      </span>
    </span>
  )
}

function Stars({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-0.5 text-warning">
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={cn("size-3.5", i < n ? "fill-current" : "opacity-25")} aria-hidden />
      ))}
      <span className="sr-only">{C.reviews.stars(n)}</span>
    </span>
  )
}

function Segment({ children }: { children: ReactNode }) {
  return <span className="inline-flex h-6 items-center rounded-full bg-muted px-2.5 text-xs font-medium text-muted-foreground ring-1 ring-inset ring-border">{children}</span>
}

function Verified() {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-success-soft px-2 text-xs font-semibold text-success-ink">
      <BadgeCheck className="size-3.5" aria-hidden /> {C.reviews.verified}
    </span>
  )
}

/** The sample marks are drawn in white, so they are turned dark to show on the light page. */
function Logo({ p }: { p: Partner & { mock?: boolean } }) {
  const img = <img src={p.logo} alt={p.name} loading="lazy" className={`h-7 w-auto max-w-[9rem] object-contain opacity-60 grayscale${p.mock ? " brightness-0" : ""} transition-opacity duration-[var(--dur-2)] hover:opacity-90 sm:h-8`} />
  return p.href ? (
    <a href={p.href} target="_blank" rel="noopener noreferrer" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      {img}
    </a>
  ) : (
    img
  )
}

/**
 * Partner logos under the key facts, as quiet grey marks. Real, permitted logos
 * only on the live site (samples in preview mode). A static row (no marquee loop).
 */
export function Partners({ items }: { items: (Partner & { mock?: boolean })[] }) {
  if (!items.length) return null
  const mock = items.some((p) => p.mock)
  return (
    <section aria-label={C.partners} className="bg-background pb-4 pt-12">
      <p className="mb-6 flex items-center justify-center gap-2 text-center text-meta font-medium text-muted-foreground">
        {C.partners} {mock ? <MockTag /> : null}
      </p>
      <ul className="container-page flex flex-wrap items-center justify-center gap-x-14 gap-y-6">
        {items.map((p) => (
          <li key={p.name}>
            <Logo p={p} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The case study: their words beside the result they reported and the campaign that got it. */
function FeaturedCase({ t }: { t: ReviewView }) {
  const c = t.campaign
  return (
    <figure data-reveal className={cn(CARD, "mt-12 grid grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]")}>
      <div className="flex flex-col p-6 sm:p-9">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-meta font-semibold text-muted-foreground">{C.reviews.caseLabel}</span>
          {t.segment ? <Segment>{t.segment}</Segment> : null}
          {t.verified ? <Verified /> : null}
          {t.mock ? <MockTag className="ms-auto" /> : null}
        </div>
        <blockquote className="mt-6 flex-1 font-display text-h3 font-semibold text-foreground">«{t.quote}»</blockquote>
        <figcaption className="mt-8">
          <Person t={t} size="lg" />
        </figcaption>
      </div>
      <div className="flex flex-col justify-between gap-8 border-t bg-canvas p-6 sm:p-9 lg:border-s lg:border-t-0">
        {t.result ? (
          <div>
            <p className="text-meta font-semibold text-muted-foreground">{C.reviews.result}</p>
            <p className="num mt-2 text-kpi font-bold text-foreground">{t.result.figure}</p>
            <p className="mt-2 font-semibold text-foreground">{t.result.label}</p>
          </div>
        ) : null}
        {c ? (
          <div className="rounded-lg border bg-card p-4">
            <p className="text-meta font-semibold text-muted-foreground">{C.reviews.campaign}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-foreground">
              <span className="inline-flex items-center gap-1">
                <Target aria-hidden className="size-3.5 text-primary" /> {c.type}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin aria-hidden className="size-3.5 text-primary" /> {c.area}
              </span>
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-meta text-muted-foreground">{C.reviews.delivered}</dt>
                <dd className="num text-h2 font-bold text-foreground">{c.delivered.toLocaleString("en-US")}</dd>
              </div>
              {c.withPhonePct != null ? (
                <div>
                  <dt className="text-meta text-muted-foreground">{C.reviews.withPhone}</dt>
                  <dd className="num text-h2 font-bold text-foreground">
                    <bdi dir="ltr">{c.withPhonePct}%</bdi>
                  </dd>
                  <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${c.withPhonePct}%` }} />
                  </span>
                </div>
              ) : null}
            </dl>
          </div>
        ) : null}
      </div>
    </figure>
  )
}

function ReviewCard({ t, i }: { t: ReviewView; i: number }) {
  return (
    <li data-reveal style={{ ["--reveal-i" as string]: i }} className={cn(CARD, "flex flex-col p-6 sm:p-7")}>
      <figure className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {t.rating ? <Stars n={t.rating} /> : null}
          {t.segment ? <Segment>{t.segment}</Segment> : null}
          {t.verified ? <Verified /> : null}
          {t.mock ? <MockTag className="ms-auto" /> : null}
        </div>
        {t.result ? (
          <p className="mt-5 flex items-baseline gap-2">
            <span className="num text-h1 font-bold text-foreground">{t.result.figure}</span>
            <span className="text-sm font-semibold text-foreground">{t.result.label}</span>
          </p>
        ) : null}
        <blockquote className="mt-4 flex-1 text-body text-foreground">«{t.quote}»</blockquote>
        {t.campaign ? (
          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta font-medium text-muted-foreground">
            <Target aria-hidden className="size-3.5 text-primary" /> {t.campaign.type} · {t.campaign.area} ·{" "}
            <span className="num">
              {t.campaign.delivered.toLocaleString("en-US")} {C.reviews.delivered}
            </span>
          </p>
        ) : null}
        {t.audio ? (
          <div className="mt-5 space-y-2">
            <AudioNote id={t.id} src={t.audio.src} label={`${C.reviews.play}: ${t.name}`} pauseLabel={C.reviews.pause} />
            <details className="text-sm text-muted-foreground">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary underline-offset-4 hover:underline">{C.reviews.transcript}</summary>
              <p className="mt-1.5 leading-7">{t.audio.transcript}</p>
            </details>
          </div>
        ) : null}
        <figcaption className="mt-6 border-t pt-5">
          <Person t={t} size="sm" />
        </figcaption>
      </figure>
    </li>
  )
}

/** The founder: a real person behind the product, reachable directly. */
export function FounderCard({ f }: { f: FounderView }) {
  const wa = f.href.includes("wa.me")
  return (
    <figure data-reveal className={cn(CARD, "flex h-full flex-col p-6 sm:p-8")}>
      {f.mock ? <MockTag className="self-end" /> : null}
      <blockquote className="mt-2 flex-1 font-display text-h3 font-semibold text-foreground">«{f.quote}»</blockquote>
      {f.audio ? (
        <div className="mt-5">
          <AudioNote id="founder" src={f.audio.src} label={`${C.reviews.play}: ${f.name}`} pauseLabel={C.reviews.pause} />
        </div>
      ) : null}
      <figcaption className="mt-7 flex flex-wrap items-center gap-4 border-t pt-6">
        <Avatar name={f.name} photo={f.photo} size="lg" />
        <span className="min-w-0">
          <span className="block font-semibold text-foreground">{f.name}</span>
          <span className="block text-meta text-muted-foreground">{C.founder.role}</span>
        </span>
        <a
          href={f.href}
          {...(f.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          data-cta="founder"
          className={cn(BTN_SECONDARY, "ms-auto h-11 px-5 text-sm")}
        >
          <MessageCircle className="size-4 text-success" aria-hidden /> {wa ? C.founder.cta : C.founder.ctaContact}
        </a>
      </figcaption>
    </figure>
  )
}

type ContactRow = { icon: ComponentType<{ className?: string }>; label: string | null; value: string; href: string | null; ltr: boolean }

/** Direct ways to reach a person (WhatsApp, email, hours). Empty fields are hidden. */
export function ContactCard({ c, children, className }: { c: ContactView | null; children?: ReactNode; className?: string }) {
  const all: (ContactRow | null)[] = c
    ? [
        c.whatsapp ? { icon: Phone, label: C.contact.whatsapp, value: c.whatsapp.label, href: c.whatsapp.href, ltr: true } : null,
        c.email ? { icon: Mail, label: C.contact.email, value: c.email.label, href: c.email.href, ltr: true } : null,
        c.hours ? { icon: Clock, label: C.contact.hours, value: c.hours, href: null, ltr: false } : null,
        c.city ? { icon: MapPin, label: null, value: c.city, href: null, ltr: false } : null,
      ]
    : []
  const rows = all.filter((r): r is ContactRow => !!r)
  return (
    <div className={cn(CARD, "flex h-full flex-col p-6 sm:p-8", className)}>
      {children}
      {rows.length ? (
        <>
          <p className={cn("flex items-center justify-between gap-2 font-semibold text-foreground", children ? "mt-7 border-t pt-6" : "")}>
            {C.contact.title} {c?.mock ? <MockTag /> : null}
          </p>
          <ul className="mt-4 space-y-2">
            {rows.map(({ icon: Icon, label, value, href, ltr }) => {
              const inner: ReactNode = (
                <>
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    {label ? <span className="block text-meta text-muted-foreground">{label}</span> : null}
                    {ltr ? (
                      <bdi dir="ltr" className="num block truncate font-semibold text-foreground">
                        {value}
                      </bdi>
                    ) : (
                      <span className="block font-semibold text-foreground">{value}</span>
                    )}
                  </span>
                </>
              )
              return (
                <li key={value}>
                  {href ? (
                    <a
                      href={href}
                      {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="flex min-h-12 items-center gap-3 rounded-lg border px-3 py-2 transition-colors duration-[var(--dur-1)] hover:border-border-strong hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
        </>
      ) : null}
    </div>
  )
}

/**
 * Proof. With reviews: a featured case study (their words, the result they
 * reported, the campaign behind it), then the other reviews, then the founder and
 * direct contact. Without real reviews nothing renders (no invented customers,
 * and no "we're new" block): the founder already sits under the hero.
 */
export function ProofSection({ proof }: { proof: SocialProof }) {
  const { reviews, founder, contact } = proof
  const people = founder || contact

  // No real reviews yet: no section at all (owner, Dec 21 2026 — nothing that says "we're new").
  if (!reviews.length) return null

  const featured = reviews.find((r) => r.featured) ?? (reviews.length >= 3 && reviews[0].result ? reviews[0] : null)
  const rest = reviews.filter((r) => r !== featured)
  const cols = rest.length === 1 ? "mx-auto max-w-xl" : rest.length === 2 || rest.length === 4 ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"
  return (
    <MkSection id="proof" labelledBy="proof-title" tone="canvas">
      <MkHeading id="proof-title" eyebrow={C.reviews.eyebrow} title={C.reviews.headline} lead={reviews.some((t) => t.mock) ? <span className="text-sm">{C.preview.samplesNote}</span> : undefined} />
      {featured ? <FeaturedCase t={featured} /> : null}
      {rest.length ? (
        <ul id="reviews" className={cn("mt-5 grid grid-cols-1 gap-5", !featured && "mt-12", cols)}>
          {rest.map((t, i) => (
            <ReviewCard key={t.id} t={t} i={i} />
          ))}
        </ul>
      ) : null}
      {people ? (
        <div className={cn("mt-14 grid grid-cols-1 gap-5", founder && contact ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : "mx-auto max-w-3xl")}>
          {founder ? <FounderCard f={founder} /> : null}
          {contact ? <ContactCard c={contact} /> : null}
        </div>
      ) : null}
    </MkSection>
  )
}
