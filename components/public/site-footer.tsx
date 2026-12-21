import Link from "next/link"
import { Logo } from "@/components/brand/logo"
import { BRAND, HOME, LANDING_INDUSTRIES, POLICY } from "@/content/copy"
import { ConsentSettingsButton } from "@/components/analytics/consent-settings-button"
import { BUSINESS } from "@/content/business"

const focusRing = "rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"

/**
 * Footer IA: product · by business type (ad landing pages) · more (individuals
 * live here only — decision D4) · legal.
 */
const COLUMNS = [
  {
    title: "المنتج",
    label: "روابط المنتج",
    links: [
      { href: "/#how", label: "إزاي بيشتغل" },
      { href: "/start", label: "ابدأ حملة" },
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
    <footer className="relative isolate mt-auto overflow-hidden border-t border-border bg-cream">
      <div aria-hidden className="bg-dots mask-fade-b pointer-events-none absolute inset-x-0 top-0 -z-10 h-36 opacity-60" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,3fr)] lg:px-8">
        <div>
          <Logo size="sm" />
          <p className="mt-4 max-w-xs text-sm leading-7 text-muted-foreground">
            {BRAND.ar} بيساعدك تلاقي عملاء مناسبين لشغلك ببيانات التواصل المتاحة، في حملة واحدة منظمة، وإنت اللي بتكلمهم بطريقتك.
          </p>
          <Link href={HOME.nav.ctaHref} data-cta="footer" className={`mt-5 inline-flex h-11 items-center justify-center rounded-lg bg-cta px-6 text-white transition-colors hover:bg-cta-hover text-[0.9375rem] font-bold ${focusRing}`}>
            {HOME.nav.cta}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.label}>
              <h2 className="text-sm font-semibold text-foreground">{c.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={`text-muted-foreground transition-colors hover:text-foreground ${focusRing}`}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs leading-5 text-[#DDE8FD] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {BRAND.ar}
            {BUSINESS.ownerName ? ` — ${BUSINESS.ownerName} (${BUSINESS.legalForm})` : ""}. كل الحقوق محفوظة. · <ConsentSettingsButton />
            {BUSINESS.email ? (
              <>
                {" · "}
                <a href={`mailto:${BUSINESS.email}`} dir="ltr" className="hover:text-foreground hover:underline">
                  {BUSINESS.email}
                </a>
              </>
            ) : null}
            {BUSINESS.phone ? (
              <>
                {" · "}
                <span dir="ltr">{BUSINESS.phone}</span>
              </>
            ) : null}
          </p>
          <p>{POLICY.sources}</p>
        </div>
      </div>
    </footer>
  )
}
