import type { Metadata } from "next"
import Link from "next/link"
import { LegalPage, LegalSection, focusRing } from "@/components/public/sections"
import { BusinessIdentity } from "@/components/public/business-identity"
import { BUSINESS } from "@/content/business"

export const metadata: Metadata = {
  title: "سياسة تقديم الخدمة | جوميكسو",
  description: "جوميكسو خدمة رقمية من غير شحن: إمتى الرصيد بيتضاف لحسابك وإزاي بتستلم نتايج حملاتك.",
}

const link = `font-medium text-foreground underline decoration-[#CBD5E1] underline-offset-4 hover:decoration-foreground ${focusRing}`

export default function DeliveryPolicyPage() {
  return (
    <LegalPage title="سياسة تقديم الخدمة" updated="أكتوبر ٢٠٢٦">
      <LegalSection id="digital" title="١. خدمة رقمية — مفيش شحن">
        <p>
          {BUSINESS.tradeName} خدمة أونلاين بالكامل. مفيش منتجات مادية بتتشحن، ومفيش مصاريف شحن. كل اللي بتشتريه بيظهر في حسابك على
          الموقع.
        </p>
      </LegalSection>

      <LegalSection id="activation" title="٢. إمتى الرصيد بيتضاف لحسابك؟">
        <ul>
          <li>
            <strong>الدفع الإلكتروني (كروت ومحافظ عن طريق بوابة الدفع):</strong> الرصيد بيتضاف تلقائيًا أول ما بوابة الدفع تأكّد العملية،
            وغالبًا خلال دقايق.
          </li>
          <li>
            <strong>تحويل فودافون كاش:</strong> بعد ما ترفع إثبات التحويل، فريقنا بيراجعه يدويًا في مواعيد العمل، والرصيد بيتضاف بعد ما
            نتأكد إن المبلغ الصح وصل.
          </li>
          <li>هيوصلك إشعار في حسابك (وعلى الإيميل) أول ما الباقة تتفعل.</li>
        </ul>
      </LegalSection>

      <LegalSection id="results" title="٣. إزاي بتستلم الخدمة؟">
        <ul>
          <li>بتعمل حملة وتختار نوع الشركات والمنطقة والعدد، والحملة بتشتغل على السيرفر وإنت بتتابع التقدّم.</li>
          <li>
            الشركات بتظهر في صفحة الحملة جوه حسابك أول بأول، وتقدر تصدّرها ملف Excel/CSV. الحملات الصغيرة بتخلص في دقايق، والكبيرة ممكن
            تاخد وقت أطول.
          </li>
          <li>تحليلات الذكاء الاصطناعي ورسايل البداية بتتجهّز بعد ما الشركات تتجمع، وبتظهر جنب كل شركة.</li>
          <li>نتايج حملاتك بتفضل في حسابك تقدر ترجعلها في أي وقت.</li>
        </ul>
      </LegalSection>

      <LegalSection id="problems" title="٤. لو حاجة ما وصلتش">
        <p>
          لو دفعت والرصيد ما اتضافش، أو حملة وقفت ومارجعلكش الرصيد، كلّمنا من{" "}
          <Link href="/contact?topic=PAYMENT_DISPUTE" className={link}>
            صفحة التواصل
          </Link>{" "}
          ومعاك رقم الطلب. الحالات دي بنرجّع فيها حقك حسب{" "}
          <Link href="/refund-policy" className={link}>
            سياسة الاسترجاع
          </Link>
          .
        </p>
        <BusinessIdentity compact />
      </LegalSection>
    </LegalPage>
  )
}
