import type { Metadata } from "next"
import Link from "next/link"
import { LegalPage, LegalSection, focusRing } from "@/components/public/sections"
import { BusinessIdentity } from "@/components/public/business-identity"
import { BUSINESS } from "@/content/business"
import { POLICY } from "@/content/copy"

export const metadata: Metadata = {
  title: "مين إحنا | جوميكسو",
  description: "جوميكسو خدمة مصرية بتساعد الشركات والمستقلين يلاقوا عملاء من الشركات — مين بيديرها وإزاي تتواصل معانا.",
}

const link = `font-medium text-foreground underline decoration-[#CBD5E1] underline-offset-4 hover:decoration-foreground ${focusRing}`

export default function AboutPage() {
  return (
    <LegalPage title={`مين إحنا`} updated="أكتوبر ٢٠٢٦" eyebrow={BUSINESS.tradeName}>
      <LegalSection id="what" title="بنعمل إيه؟">
        <p>
          {BUSINESS.tradeName} ({BUSINESS.tradeNameEn}) خدمة أونلاين مصرية بتساعدك تلاقي شركات مناسبة تبيعلها خدمتك: بتختار نوع الشركات
          والمنطقة، وبنجمعلك الشركات وبيانات التواصل المتاحة عنها من مصادر عامة ومرخّصة، ونجهّزلك فكرة بيع ورسالة بداية لكل شركة.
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
