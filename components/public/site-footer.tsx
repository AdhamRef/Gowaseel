import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { PayMarks } from "@/components/brand/pay-marks"
import { BRAND, HOME, LANDING_INDUSTRIES, POLICY } from "@/content/copy"
import { ConsentSettingsButton } from "@/components/analytics/consent-settings-button"
import { BUSINESS } from "@/content/business"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/components/public/cn"

const focusRing = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/**
 * Footer IA: product · by business type (ad landing pages) · more (individuals
 * live here only — decision D4) · legal. A calm canvas footer: identity, the
 * payment method (text marks), legal links. The CTA hides on pages with a final
 * band (globals.css `html:has(#final)`).
 */
const COLUMNS = [
  {
    title: "المنتج",
    label: "روابط المنتج",
    links: [
      { href: "/#how", label: "إزاي بيشتغل" },
      { href: "/start", label: "جهّز خطتك ببلاش" },
      { href: "/pricing", label: "الأسعار" },
      { href: "/auth/signin", label: "دخول" },
    ],
  },
  {
    title: "حسب نشاطك",
    label: "صفحات حسب نوع النشاط",
    links: LANDING_INDUSTRIES.map((i) => ({ href: `/for/${i.slug}`, label: i.label ?? i.seller })),
  },
  {
    title: "أكتر",
    label: "روابط إضافية",
    links: [
      { href: "/for-individuals", label: "للأفراد والفريلانسرز" },
      { href: "/about", label: "مين إحنا" },
      { href: "/contact?topic=SUPPORT", label: "المساعدة والدعم" },
      { href: "/contact", label: "تواصل معانا" },
    ],
  },
  {
    title: "قانوني",
    label: "روابط قانونية",
    links: [
      { href: "/privacy", label: "سياسة الخصوصية" },
      { href: "/terms", label: "الشروط والأحكام" },
      { href: "/refund-policy", label: "الاسترجاع والإلغاء" },
      { href: "/delivery-policy", label: "تقديم الخدمة" },
      { href: "/acceptable-use", label: "الاستخدام المقبول" },
      { href: "/contact?topic=OPT_OUT", label: "طلب إزالة بيانات" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-canvas">
      <div className="container-page grid gap-10 py-14 md:py-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,3fr)]">
        <div>
          <Logo size="sm" />
          <p className="mt-4 max-w-xs text-meta text-muted-foreground">
            {BRAND.ar} بيساعدك تلاقي عملاء مناسبين لشغلك ببيانات التواصل المتاحة، في حملة واحدة منظمة، وإنت اللي بتكلمهم بطريقتك.
          </p>
          <Link href={HOME.nav.ctaHref} data-cta="footer" className={cn(buttonVariants({ size: "default" }), "group mt-5")}>
            {HOME.nav.cta}
            <ArrowLeft className="size-4 transition-transform duration-[var(--dur-2)] group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
          </Link>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="text-meta text-muted-foreground">الدفع</span>
            <PayMarks size="sm" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.label}>
              <h2 className="text-sm font-semibold text-foreground">{c.title}</h2>
              <ul className="mt-3 text-sm">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={cn("inline-flex min-h-11 items-center text-muted-foreground transition-colors duration-[var(--dur-1)] hover:text-foreground", focusRing)}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t">
        <div className="container-page flex flex-col gap-2 py-5 text-meta text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
          <p>
            © {new Date().getFullYear()} {BRAND.ar}
            {BUSINESS.ownerName ? ` — ${BUSINESS.ownerName}، ${BUSINESS.legalForm.replace(/\s*\(.*\)\s*$/, "")}` : ""}. كل الحقوق محفوظة. · <ConsentSettingsButton />
            {BUSINESS.email ? (
              <>
                {" · "}
                <a href={`mailto:${BUSINESS.email}`} className="hover:text-foreground hover:underline">
                  <bdi dir="ltr">{BUSINESS.email}</bdi>
                </a>
              </>
            ) : null}
            {BUSINESS.phone ? (
              <>
                {" · "}
                <bdi dir="ltr" className="num">
                  {BUSINESS.phone}
                </bdi>
              </>
            ) : null}
          </p>
          <p>{POLICY.sources}</p>
        </div>
      </div>
    </footer>
  )
}
