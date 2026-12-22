import type { Metadata, Viewport } from "next"
import Link from "next/link"
import { BadgeCheck, ListChecks, MessageCircle, Search } from "lucide-react"
import { BenefitGrid, CtaBand, CtaLink, Forward, LEGAL_LINKS, PublicShell, Section, SectionHeading, SplitHero, Stage, focusRing, textLink } from "@/components/public/sections"
import { BusinessIdentity } from "@/components/public/business-identity"
import { buttonVariants } from "@/components/ui/button"
import { BUSINESS, REFUND_TERMS, digitsOnly } from "@/content/business"
import { POLICY } from "@/content/copy"
import { FOUNDER } from "@/content/social-proof"
import { CATEGORIES } from "@/server/taxonomy/categories"
import { GOVERNORATES } from "@/server/taxonomy/geo"
import { cn } from "@/components/public/cn"

export const metadata: Metadata = {
  title: "مين إحنا",
  description: "جوميكسو خدمة مصرية بتساعد أصحاب الشغل يلاقوا عملاء جداد ببيانات التواصل المتاحة — مين بيديرها وإزاي تكلّمه.",
}

export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light" }

const TYPES = Math.floor(CATEGORIES.length / 10) * 10

const WORK = [
  { icon: <Search />, title: "إنت بتختار", body: "نوع العملاء والمنطقة اللي بتبيع فيها." },
  { icon: <ListChecks />, title: "إحنا بنجمع", body: "قايمة عملاء ببيانات التواصل المنشورة للعامة عنهم." },
  { icon: <BadgeCheck />, title: "والمصدر قدامك", body: "مع كل عميل مصدره وتاريخ جلبه." },
]

/**
 * About — the person behind the service, up front (real photo, name and words;
 * content/social-proof.ts), then what it does, who is responsible for the money,
 * and the policies.
 */
export default function AboutPage() {
  const wa = BUSINESS.whatsapp ? `https://wa.me/${digitsOnly(BUSINESS.whatsapp)}` : null
  const founder = FOUNDER.enabled && !!BUSINESS.ownerName
  const facts = [
    { figure: `+${TYPES}`, label: "نوع نشاط تستهدفه" },
    { figure: String(GOVERNORATES.length), label: "محافظة في مصر" },
    { figure: `${REFUND_TERMS.unusedRefundDays}`, label: "يوم تسترد فيهم تمن الرصيد اللي ما استخدمتوش" },
  ]
  return (
    <PublicShell>
      <SplitHero
        eyebrow="مين إحنا"
        title={
          <>
            ورا جوميكسو <span className="text-primary">شخص حقيقي تقدر تكلّمه.</span>
          </>
        }
        lead="خدمة مصرية بتساعدك تلاقي عملاء جداد لشغلك، من غير ما تضيّع يومك في التدوير."
        actions={
          <>
            <CtaLink href="/start" dataCta="about-hero">
              جهّز خطتك ببلاش <Forward className="size-5" />
            </CtaLink>
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" data-cta="about-founder" className={cn(buttonVariants({ variant: "outline", size: "xl" }))}>
                <MessageCircle className="size-5 text-success" aria-hidden /> كلّمني واتساب
              </a>
            ) : null}
          </>
        }
        visual={
          founder ? (
            <Stage className="p-7 text-center sm:p-12">
              <figure>
                {FOUNDER.photo ? (
                  <img src={FOUNDER.photo} alt={BUSINESS.ownerName} width={176} height={176} className="mx-auto size-36 rounded-full object-cover shadow-xl ring-8 ring-white/20 sm:size-44" />
                ) : null}
                <blockquote className="mx-auto mt-7 max-w-[26rem] font-display text-h3 font-bold leading-relaxed text-white sm:text-h2">«{FOUNDER.quote}»</blockquote>
                <figcaption className="mt-4 text-body text-white/85">
                  <span className="font-semibold text-white">{BUSINESS.ownerName}</span> · صاحب جوميكسو
                </figcaption>
              </figure>
            </Stage>
          ) : null
        }
      />

      <Section labelledBy="what">
        <SectionHeading id="what" title="بنعمل إيه؟" lead="إحنا بنجمعلك العملاء، وإنت اللي بتكلمهم بنفسك." center />
        <BenefitGrid items={WORK} cols={3} />
        <dl className="mt-6 grid overflow-hidden rounded-3xl bg-accent sm:grid-cols-3">
          {facts.map((f, i) => (
            <div key={f.label} className={cn("flex flex-col items-center px-6 py-7 text-center", i > 0 && "border-t border-primary/15 sm:border-s sm:border-t-0")}>
              <dt className="order-2 mt-1 max-w-[14rem] text-meta text-muted-foreground">{f.label}</dt>
              <dd className="num order-1 font-display text-display font-bold text-primary">
                <bdi dir="ltr">{f.figure}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section labelledBy="who" tone="cream">
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 id="who" className="font-display text-h1 font-bold text-foreground">
              مين المسؤول عن فلوسك؟
            </h2>
            <p className="mt-4 text-lead text-muted-foreground">
              {BUSINESS.ownerName ? (
                <>
                  <strong className="text-foreground">{BUSINESS.ownerName}</strong> بيدير الخدمة كـ{BUSINESS.legalForm} في مصر، وهو المسؤول عنها وعن المدفوعات اللي بتتم على الموقع.
                </>
              ) : (
                <>الخدمة بيديرها {BUSINESS.legalForm} في مصر، وهو المسؤول عنها وعن المدفوعات اللي بتتم على الموقع.</>
              )}
            </p>
            <BusinessIdentity className="mt-6 rounded-3xl p-6" />
          </div>
          <div id="pricing">
            <h2 className="font-display text-h2 font-bold text-foreground">قواعد الدفع عندنا</h2>
            <ul className="mt-5 space-y-3">
              {[POLICY.oneTime, "رصيدك مالوش تاريخ انتهاء.", POLICY.chargeOnDelivery].map((t) => (
                <li key={t} className="flex items-start gap-3 rounded-2xl border bg-card p-4 text-body text-foreground shadow-card">
                  <BadgeCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-primary" /> {t}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-body text-muted-foreground">
              كل الأسعار بالجنيه المصري في{" "}
              <Link href="/pricing" className={textLink}>
                صفحة الأسعار
              </Link>
              .
            </p>
          </div>
        </div>
        <nav aria-label="السياسات" className="mt-12 flex flex-wrap items-center gap-2 border-t pt-8">
          <span className="me-2 font-semibold text-foreground">السياسات</span>
          {LEGAL_LINKS.filter((l) => l.href !== "/about").map((l) => (
            <Link key={l.href} href={l.href} className={cn("inline-flex h-11 items-center rounded-full border bg-card px-4 text-sm font-medium text-foreground hover:border-border-strong", focusRing)}>
              {l.label}
            </Link>
          ))}
        </nav>
      </Section>

      <CtaBand id="about-final" title="شوف خطتك قبل ما تدفع جنيه" lead="شاشتين، من غير تسجيل ولا دفع.">
        <CtaLink href="/start" dataCta="about-final" className="w-full sm:w-auto">
          جهّز خطتك ببلاش <Forward className="size-5" />
        </CtaLink>
      </CtaBand>
    </PublicShell>
  )
}
