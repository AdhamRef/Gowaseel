import type { Metadata } from "next"
import Link from "next/link"
import { LegalPage, LegalSection, focusRing } from "@/components/public/sections"
import { BusinessIdentity } from "@/components/public/business-identity"
import { BUSINESS, REFUND_TERMS } from "@/content/business"
import { formatNumber } from "@/lib/client/format"

export const metadata: Metadata = {
  title: "الشروط والأحكام | جوميكسو",
  description: "شروط استخدام جوميكسو: الحساب، الباقات والرصيد، الدفع، الاسترجاع، وحدود المسؤولية.",
}

const link = `font-medium text-foreground underline decoration-[#CBD5E1] underline-offset-4 hover:decoration-foreground ${focusRing}`

export default function TermsPage() {
  return (
    <LegalPage title="الشروط والأحكام" updated="أكتوبر ٢٠٢٦">
      <LegalSection id="who" title="١. مين بيقدّم الخدمة">
        <p>
          «{BUSINESS.tradeName}» ({BUSINESS.tradeNameEn}) خدمة بيقدّمها{BUSINESS.ownerName ? <> <strong>{BUSINESS.ownerName}</strong></> : null}{" "}
          ({BUSINESS.legalForm}) في جمهورية مصر العربية. في الشروط دي «إحنا» يعني مقدّم الخدمة، و«إنت» يعني صاحب الحساب.
        </p>
        <BusinessIdentity compact />
      </LegalSection>

      <LegalSection id="accept" title="٢. الموافقة على الشروط">
        <p>
          باستخدامك للموقع أو إنشاء حساب، إنت موافق على الشروط دي وعلى{" "}
          <Link href="/privacy" className={link}>
            سياسة الخصوصية
          </Link>{" "}
          و
          <Link href="/refund-policy" className={link}>
            سياسة الاسترجاع والإلغاء
          </Link>{" "}
          و
          <Link href="/delivery-policy" className={link}>
            سياسة تقديم الخدمة
          </Link>{" "}
          و
          <Link href="/acceptable-use" className={link}>
            سياسة الاستخدام المقبول
          </Link>
          . لازم يكون سنك ١٨ سنة أو أكتر، أو تكون بتستخدم الخدمة نيابة عن نشاط تجاري مفوّضك.
        </p>
      </LegalSection>

      <LegalSection id="service" title="٣. الخدمة">
        <p>
          {BUSINESS.tradeName} أداة أونلاين لاكتشاف الأنشطة التجارية في مصر وتجهيز قوائم للتواصل المهني، مع تحليلات ورسايل بداية بالذكاء
          الاصطناعي. البيانات جاية من مصادر عامة أو مرخّصة، ودقتها وحداثتها وتغطيتها بتختلف، ومش كل سجل فيه كل الحقول. إحنا مش بنبعت رسايل
          نيابة عنك.
        </p>
      </LegalSection>

      <LegalSection id="account" title="٤. حسابك">
        <ul>
          <li>إنت مسؤول عن صحة بيانات التسجيل وعن سرية كلمة السر وعن أي استخدام لحسابك.</li>
          <li>الحساب شخصي ومش قابل للبيع أو المشاركة مع ناس برة نشاطك.</li>
          <li>لو لاحظت استخدام غير مصرح بيه لحسابك، بلّغنا فورًا من صفحة التواصل.</li>
        </ul>
      </LegalSection>

      <LegalSection id="credits" title="٥. الباقات والرصيد">
        <ul>
          <li>الباقات بتتدفع مرة واحدة بالجنيه المصري، ومفيش اشتراك ولا تجديد تلقائي. الأسعار الحالية موجودة في <Link href="/pricing" className={link}>صفحة الأسعار</Link>.</li>
          <li>الباقة بتضيف رصيد لحسابك (شركات وتحليلات حسب الباقة)، والرصيد مالوش تاريخ انتهاء.</li>
          <li>بيتخصم رصيد لكل شركة فريدة ومؤهلة اتسلّمتلك. الرصيد بيتحجز قبل الحملة كحد أقصى، واللي مااتستخدمش بيرجع لرصيدك. المكرر وغير الصالح مش بيتحسب.</li>
          <li>الرصيد مالوش قيمة نقدية، ومش قابل للتحويل لحساب تاني، ومش بيترد كفلوس إلا حسب سياسة الاسترجاع.</li>
          <li>الأسعار ممكن تتغير، والسعر المسجّل في طلبك وقت إنشائه هو اللي بيتطبّق عليه.</li>
          <li>
            مميزات الباقة (زي الوصول لمكتبة جوميكسو، الاستبدال المجاني للأرقام اللي مش شغالة، والدعم بأولوية) بتتسجّل مع طلبك وقت إنشائه. الوصول للمكتبة بيتفتح بعد
            تأكيد الدفع ومالوش تاريخ انتهاء، وأي شركة تاخدها منها بتتحسب من رصيدك زي الحملة. من حقنا نوقف الوصول للمكتبة لو اتخالفت{" "}
            <Link href="/acceptable-use" className={link}>
              سياسة الاستخدام المقبول
            </Link>
            .
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="payments" title="٦. الدفع">
        <ul>
          <li>
            طرق الدفع المتاحة بتظهر لك في صفحة الدفع. الدفع بالكروت البنكية والمحافظ الإلكترونية بيتم عن طريق <strong>بوابة دفع مرخّصة</strong>،
            وإحنا <strong>مش بنشوف ولا بنخزّن بيانات كارتك</strong> — بوابة الدفع هي اللي بتعالجها.
          </li>
          <li>
            في الدفع بتحويل فودافون كاش، بترفع إثبات التحويل، وفريقنا بيراجعه يدويًا، والباقة بتتفعل بعد ما نتأكد إن المبلغ الصح وصل.
          </li>
          <li>من حقنا نطلب معلومات إضافية أو نرفض أو نسترجع أي عملية فيها شبهة احتيال أو مبلغ غير مطابق.</li>
        </ul>
      </LegalSection>

      <LegalSection id="refunds" title="٧. الاسترجاع والإلغاء">
        <p>
          تقدر تسترجع ثمن الباقة كامل لو ما استخدمتش منها أي رصيد خلال {formatNumber(REFUND_TERMS.unusedRefundDays)} يوم من تفعيلها، والأخطاء
          من ناحيتنا (زي الخصم المكرر) بنرجّعها دايمًا. التفاصيل وطريقة الطلب في{" "}
          <Link href="/refund-policy" className={link}>
            سياسة الاسترجاع والإلغاء
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection id="use" title="٨. الاستخدام المسموح">
        <p>
          إنت مسؤول عن طريقة تواصلك مع الشركات والتزامك بالقانون المصري و
          <Link href="/acceptable-use" className={link}>
            سياسة الاستخدام المقبول
          </Link>
          ، ومنها: ممنوع الإزعاج أو الرسايل الجماعية غير المرغوبة، وممنوع إعادة بيع البيانات، وممنوع أي استخدام مخالف للقانون.
        </p>
      </LegalSection>

      <LegalSection id="ip" title="٩. الملكية الفكرية">
        <p>
          الموقع والبرمجيات والتصميم والمحتوى ملك لمقدّم الخدمة. نتايج حملاتك (القوائم والرسايل اللي اتجهزتلك) من حقك تستخدمها في شغلك حسب
          الشروط دي.
        </p>
      </LegalSection>

      <LegalSection id="no-guarantee" title="١٠. مفيش ضمانات">
        <p>
          الخدمة بتتقدّم «زي ما هي». مش بنضمن دقة أو اكتمال أو حداثة أي سجل، ولا بنضمن رد أو مبيعات من استخدامك للبيانات.
        </p>
      </LegalSection>

      <LegalSection id="liability" title="١١. حدود المسؤولية">
        <p>
          في حدود ما يسمح بيه القانون، مسؤوليتنا الإجمالية عن أي مطالبة مش هتزيد عن المبلغ اللي دفعته لينا خلال الـ ٣ شهور اللي قبل المطالبة.
        </p>
      </LegalSection>

      <LegalSection id="termination" title="١٢. إيقاف الحساب">
        <p>
          من حقنا نوقف أو نقيّد أي حساب يخالف الشروط أو سياسة الاستخدام المقبول. وتقدر تطلب حذف حسابك في أي وقت من الإعدادات (شوف سياسة
          الاسترجاع قبل الحذف لو عندك رصيد مااتستخدمش).
        </p>
      </LegalSection>

      <LegalSection id="changes" title="١٣. تعديل الشروط">
        <p>ممكن نعدّل الشروط دي. أي تغيير مهم هنوضحه على الموقع قبل ما يتطبّق، والطلبات اللي اتعملت قبل التعديل بتفضل على شروطها.</p>
      </LegalSection>

      <LegalSection id="law" title="١٤. القانون الواجب التطبيق والتواصل">
        <p>
          الشروط دي بتخضع لقوانين جمهورية مصر العربية. لأي سؤال أو شكوى تواصل معانا من{" "}
          <Link href="/contact" className={link}>
            صفحة التواصل
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  )
}
