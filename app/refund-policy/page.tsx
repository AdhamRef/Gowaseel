import type { Metadata } from "next"
import Link from "next/link"
import { LegalPage, LegalSection, focusRing } from "@/components/public/sections"
import { BusinessIdentity } from "@/components/public/business-identity"
import { BUSINESS, REFUND_TERMS } from "@/content/business"
import { formatNumber } from "@/lib/client/format"

export const metadata: Metadata = {
  title: "سياسة الاسترجاع والإلغاء | جوميكسو",
  description: "إمتى تقدر تسترجع فلوسك من جوميكسو، وإزاي تطلب الاسترجاع، والمدة اللي بياخدها.",
}

const link = `font-medium text-foreground underline decoration-[#CBD5E1] underline-offset-4 hover:decoration-foreground ${focusRing}`

export default function RefundPolicyPage() {
  const days = formatNumber(REFUND_TERMS.unusedRefundDays)
  const review = formatNumber(REFUND_TERMS.reviewBusinessDays)
  return (
    <LegalPage title="سياسة الاسترجاع والإلغاء" updated="أكتوبر ٢٠٢٦">
      <LegalSection id="what" title="١. إنت بتشتري إيه؟">
        <p>
          {BUSINESS.tradeName} خدمة رقمية. الباقات بتضيف <strong>رصيد مدفوع مقدمًا</strong> لحسابك (شركات وتحليلات بالذكاء الاصطناعي حسب
          الباقة)، وبتستخدمه وقت ما تحب في حملاتك. مفيش منتجات بتتشحن، ومفيش اشتراك بيتجدد تلقائي — كل باقة دفعة واحدة، والرصيد مالوش
          تاريخ انتهاء.
        </p>
      </LegalSection>

      <LegalSection id="full" title="٢. استرجاع كامل للباقة اللي مااتستخدمتش">
        <p>
          لو اشتريت باقة و<strong>ما استخدمتش منها أي رصيد</strong>، تقدر تطلب استرجاع المبلغ كامل خلال <strong>{days} يوم</strong> من
          تفعيل الباقة. بعد الاسترجاع الرصيد بتاع الباقة بيتشال من حسابك.
        </p>
      </LegalSection>

      <LegalSection id="used" title="٣. الرصيد اللي اتستخدم">
        <ul>
          <li>
            الشركات اللي اتسلّمتلك في حملة، والتحليلات اللي اتعملت، <strong>مش بتترد</strong>، لأن الخدمة اتقدمت فعلًا وبتكلّفنا مصادر
            بيانات وذكاء اصطناعي وقت التنفيذ.
          </li>
          <li>
            لو الباقة اتستخدم جزء منها، مش بنرجّع فلوس الجزء الباقي، لكنه بيفضل في حسابك من غير تاريخ انتهاء وتقدر تستخدمه في أي وقت.
          </li>
          <li>
            الرصيد اللي بيتحجز لحملة ومااتستخدمش (لو الحملة جابت شركات أقل من المطلوب، أو اتلغت) <strong>بيرجع لرصيدك تلقائيًا</strong>،
            من غير ما تطلب.
          </li>
          <li>المعاينة المجانية مش بتخصم أي فلوس.</li>
        </ul>
      </LegalSection>

      <LegalSection id="errors" title="٤. أخطاء من ناحيتنا — بنرجّعها دايمًا">
        <p>بغض النظر عن المدة أو الاستخدام، بنرجّعلك حقك كامل في الحالات دي:</p>
        <ul>
          <li>اتخصم منك المبلغ أكتر من مرة لنفس الطلب.</li>
          <li>دفعت والباقة ما اتفعلتش، ومقدرناش نفعّلها.</li>
          <li>اتحسبت عليك شركة مكررة أو سجل غير صالح بسبب خطأ فني عندنا.</li>
        </ul>
        <p>حسب الحالة، بنرجّع الفلوس لوسيلة الدفع، أو بنرجّع الرصيد لحسابك لو إنت فضّلت كده.</p>
      </LegalSection>

      <LegalSection id="replacement" title="٥. استبدال الأرقام اللي مش شغالة (في الباقات اللي فيها الاستبدال)">
        <p>لو باقتك فيها «استبدال مجاني لأي رقم مش شغال» (زي ما هو مكتوب في صفحة الأسعار وقت شرائك)، وطلع رقم تليفون شركة اتسلمتلك مش شغال:</p>
        <ul>
          <li>
            ابعتلنا من{" "}
            <Link href="/contact?topic=LEAD_REPLACEMENT" className={link}>
              صفحة التواصل
            </Link>{" "}
            واختار «استبدال رقم مش شغال»، واكتب اسم الحملة واسم الشركة والرقم.
          </li>
          <li>بنراجع الطلب خلال <strong>{review} أيام عمل</strong>، ولو الرقم فعلًا مش شغال بنرجّعلك شركة في رصيدك تاخد بيها شركة تانية.</li>
          <li>الاستبدال على رقم التليفون بس، ومش بيشمل شركة ردت ومش مهتمة أو رقم شغال بس محدش رد عليه.</li>
        </ul>
      </LegalSection>

      <LegalSection id="how" title="٦. إزاي تطلب الاسترجاع؟">
        <ol>
          <li>
            ابعتلنا من{" "}
            <Link href="/contact?topic=PAYMENT_DISPUTE" className={link}>
              صفحة التواصل
            </Link>{" "}
            واختار «مشكلة في الدفع»{BUSINESS.email ? <>، أو على الإيميل <a href={`mailto:${BUSINESS.email}`} dir="ltr" className={link}>{BUSINESS.email}</a></> : null}.
          </li>
          <li>اكتب رقم الطلب (موجود في صفحة «رصيدك والباقات» في حسابك) والإيميل المسجّل بيه، وسبب الطلب.</li>
          <li>بنراجع الطلب ونرد عليك خلال <strong>{review} أيام عمل</strong>.</li>
          <li>
            لو اتوافق على الاسترجاع، الفلوس بترجع <strong>لنفس وسيلة الدفع</strong> اللي دفعت بيها خلال {REFUND_TERMS.payoutBusinessDays}.
            الكروت البنكية بتعتمد على البنك المصدر للكارت، وتحويلات فودافون كاش بترجع لنفس المحفظة اللي حوّلت منها.
          </li>
        </ol>
      </LegalSection>

      <LegalSection id="cancel" title="٧. الإلغاء">
        <ul>
          <li>تقدر تلغي أي طلب شراء قبل ما تدفع؛ الطلب اللي مااتدفعش بيتلغي تلقائيًا بعد مدته.</li>
          <li>مفيش اشتراكات شهرية ولا تجديد تلقائي، فمفيش حاجة محتاج تلغيها علشان ماتتخصمش تاني.</li>
          <li>تقدر توقف أي حملة شغالة، والرصيد اللي ما اتستخدمش فيها بيرجع لحسابك.</li>
          <li>
            حذف الحساب مش بيعمل استرجاع تلقائي للرصيد. لو عندك باقة مااتستخدمتش جوه مدة الـ {days} يوم، اطلب الاسترجاع الأول وبعدين احذف
            الحساب.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="disputes" title="٨. الاعتراض على عملية دفع">
        <p>
          لو عندك أي مشكلة في عملية دفع، كلّمنا الأول — غالبًا بنحلها أسرع من الاعتراض عن طريق البنك. لو فتحت اعتراض (Chargeback) على
          عملية، ممكن نوقف الرصيد المرتبط بيها لحد ما الاعتراض يخلص.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="٩. للتواصل">
        <BusinessIdentity compact />
        <p>
          السياسة دي جزء من{" "}
          <Link href="/terms" className={link}>
            الشروط والأحكام
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  )
}
