import type { Metadata } from "next"
import Link from "next/link"
import { MessageCircle } from "lucide-react"
import { LegalPage, LegalSection, focusRing } from "@/components/public/sections"
import { BusinessIdentity } from "@/components/public/business-identity"
import { BTN_SECONDARY } from "@/components/public/landing/ui"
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

const link = `font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary ${focusRing}`
const TYPES = Math.floor(CATEGORIES.length / 10) * 10

/**
 * About — the founder up front (real photo, name and words; content/social-proof.ts),
 * then what the service does, who runs it, the facts that matter before paying,
 * and the policies. Reading template (44rem column + table of contents).
 */
export default function AboutPage() {
  const wa = BUSINESS.whatsapp ? `https://wa.me/${digitsOnly(BUSINESS.whatsapp)}` : null
  const facts = [
    { figure: `+${TYPES}`, label: "نوع نشاط تستهدفه" },
    { figure: String(GOVERNORATES.length), label: "محافظة في مصر" },
    { figure: `${REFUND_TERMS.unusedRefundDays}`, label: "يوم تسترد فيهم تمن الرصيد اللي ما استخدمتوش" },
  ]
  return (
    <LegalPage title="مين إحنا" updated="ديسمبر 2026" eyebrow={BUSINESS.tradeName} lead="خدمة مصرية صغيرة، وراها شخص حقيقي تقدر تكلّمه.">
      {FOUNDER.enabled && BUSINESS.ownerName ? (
        <figure className="flex flex-col gap-5 rounded-xl border bg-card p-6 shadow-card sm:flex-row sm:items-start">
          {FOUNDER.photo ? (
            <img src={FOUNDER.photo} alt={BUSINESS.ownerName} width={96} height={96} className="size-24 shrink-0 rounded-full object-cover ring-4 ring-accent" />
          ) : null}
          <div className="min-w-0">
            <blockquote className="font-display text-h3 font-semibold text-foreground">«{FOUNDER.quote}»</blockquote>
            <figcaption className="mt-3 text-meta text-muted-foreground">
              <span className="font-semibold text-foreground">{BUSINESS.ownerName}</span> · صاحب جوميكسو
            </figcaption>
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" data-cta="about-founder" className={cn(BTN_SECONDARY, "mt-4 h-11 px-4 text-sm")}>
                <MessageCircle className="size-4 text-success" aria-hidden /> كلّمني واتساب
              </a>
            ) : null}
          </div>
        </figure>
      ) : null}

      <dl className="grid grid-cols-1 overflow-hidden rounded-xl border bg-card sm:grid-cols-3">
        {facts.map((f, i) => (
          <div key={f.label} className={cn("flex flex-col px-5 py-4", i > 0 && "border-t sm:border-s sm:border-t-0")}>
            <dt className="order-2 text-meta text-muted-foreground">{f.label}</dt>
            <dd className="num order-1 font-display text-h2 font-bold text-foreground">
              <bdi dir="ltr">{f.figure}</bdi>
            </dd>
          </div>
        ))}
      </dl>

      <LegalSection id="what" title="بنعمل إيه؟">
        <p>
          {BUSINESS.tradeName} ({BUSINESS.tradeNameEn}) خدمة أونلاين مصرية بتساعدك تلاقي عملاء جداد لشغلك: بتختار نوع العملاء والمنطقة،
          وبنجمعلك قايمة عملاء ببيانات التواصل المنشورة للعامة عنهم، ومع كل عميل مصدره وتاريخ جلبه.
        </p>
        <p>{POLICY.noBulkSend}</p>
      </LegalSection>

      <LegalSection id="who" title="مين بيدير الخدمة؟">
        <p>
          {BUSINESS.ownerName ? (
            <>
              الخدمة بيديرها <strong>{BUSINESS.ownerName}</strong> كـ{BUSINESS.legalForm} في مصر، وهو المسؤول عن الخدمة وعن المدفوعات اللي
              بتتم على الموقع.
            </>
          ) : (
            <>الخدمة بيديرها {BUSINESS.legalForm} في مصر، وهو المسؤول عن الخدمة وعن المدفوعات اللي بتتم على الموقع.</>
          )}
        </p>
        <BusinessIdentity />
      </LegalSection>

      <LegalSection id="pricing" title="الأسعار والدفع">
        <ul>
          <li>
            كل الأسعار بالجنيه المصري وموجودة في{" "}
            <Link href="/pricing" className={link}>
              صفحة الأسعار
            </Link>
            .
          </li>
          <li>{POLICY.oneTime}</li>
          <li>{POLICY.noExpiry}</li>
          <li>{POLICY.chargeOnDelivery}</li>
        </ul>
      </LegalSection>

      <LegalSection id="policies" title="السياسات">
        <ul>
          <li>
            <Link href="/terms" className={link}>
              الشروط والأحكام
            </Link>
          </li>
          <li>
            <Link href="/privacy" className={link}>
              سياسة الخصوصية
            </Link>
          </li>
          <li>
            <Link href="/refund-policy" className={link}>
              سياسة الاسترجاع والإلغاء
            </Link>
          </li>
          <li>
            <Link href="/delivery-policy" className={link}>
              سياسة تقديم الخدمة
            </Link>
          </li>
          <li>
            <Link href="/acceptable-use" className={link}>
              سياسة الاستخدام المقبول
            </Link>
          </li>
        </ul>
      </LegalSection>
    </LegalPage>
  )
}
