import type { Metadata } from "next"
import Link from "next/link"
import { LegalPage, LegalSection, focusRing } from "@/components/public/sections"
import { BusinessIdentity } from "@/components/public/business-identity"
import { BUSINESS, REFUND_TERMS } from "@/content/business"
import { PLANS, planCompanies } from "@/content/plans"
import { formatNumber } from "@/lib/client/format"

export const metadata: Metadata = {
  title: "سياسة الاسترجاع والإلغاء",
  description: "إمتى تقدر تسترجع فلوسك من جوميكسو، وإزاي تطلب الاسترجاع، والمدة اللي بياخدها.",
}

const link = `font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary ${focusRing}`

/** Worked example from the recommended plan: 60% of the balance delivered, 40% refunded at the plan's own per-client price. */
function example() {
  const p = PLANS.find((x) => x.highlighted) ?? PLANS[0]
  const total = planCompanies(p)
  const delivered = Math.round(total * 0.6)
  const refund = Math.floor((p.priceEgp * (total - delivered)) / total)
  return { name: p.name, price: formatNumber(p.priceEgp), total: formatNumber(total), delivered: formatNumber(delivered), left: formatNumber(total - delivered), refund: formatNumber(refund) }
}

export default function RefundPolicyPage() {
  const days = formatNumber(REFUND_TERMS.unusedRefundDays)
  const review = formatNumber(REFUND_TERMS.reviewBusinessDays)
  const ex = example()
  const replacementPlans = PLANS.filter((p) => p.replacementGuarantee).map((p) => p.name)
  return (
    <LegalPage
      title="سياسة الاسترجاع والإلغاء"
      updated="ديسمبر 2026"
      summary={[
        `خلال ${days} يوم من تفعيل الباقة، تقدر تسترد تمن الرصيد اللي ما استخدمتوش.`,
        "المكرر واللي من غير بيانات تواصل مش بيتحسبوا من رصيدك.",
        "العميل اللي وصلك ببيانات تواصله مش بيترد تمنه.",
        `ابعت طلبك برقم الطلب، وبنرد خلال ${review} أيام عمل. ولو اتوافق عليه، الفلوس بترجع لنفس وسيلة الدفع خلال ${REFUND_TERMS.payoutBusinessDays}.`,
      ]}
    >
      <LegalSection id="what" title="1. إنت بتشتري إيه؟">
        <p>
          {BUSINESS.tradeName} خدمة رقمية. الباقات بتضيف <strong>رصيد عملاء مدفوع مقدمًا</strong> لحسابك (ومعاه تحليلات بالذكاء الاصطناعي حسب
          الباقة)، وبتستخدمه في حملاتك. مفيش منتجات بتتشحن، ومفيش اشتراك بيتجدد تلقائي: كل باقة دفعة واحدة، والرصيد مالوش تاريخ انتهاء.
        </p>
      </LegalSection>

      <LegalSection id="auto" title="2. اللي مش بيتحسب عليك أصلًا (تلقائي، من غير ما تطلب)">
        <ul>
          <li>العميل المكرر، واللي مالوش بيانات تواصل، أو ناقصه التليفون أو الموقع اللي طلبته، <strong>مش بيتحسب من رصيدك</strong>.</li>
          <li>
            لو حملة جابت عملاء أقل من المطلوب، أو وقّفتها، الرصيد اللي اتحجز لها وما اتستخدمش <strong>بيرجع لحسابك تلقائيًا</strong>.
          </li>
          <li>الخطة المجانية مش بتخصم أي فلوس.</li>
        </ul>
      </LegalSection>

      <LegalSection id="unused" title={`3. استرجاع تمن الرصيد اللي ما استخدمتوش (أول ${days} يوم)`}>
        <ul>
          <li>
            خلال <strong>{days} يوم</strong> من تفعيل الباقة، تقدر تطلب استرجاع تمن الرصيد الباقي منها، <strong>حتى لو استخدمت جزء منها</strong>.
          </li>
          <li>
            بنحسب المبلغ بسعر العميل في باقتك: سعر الباقة ÷ عدد العملاء اللي فيها × العملاء اللي لسه في رصيدك من الباقة دي. مثلًا {ex.name}{" "}
            بـ{ex.price} جنيه فيها {ex.total} عميل، ولو اتسلّمك {ex.delivered} عميل وفضل {ex.left}، بيرجعلك <strong>{ex.refund} جنيه</strong>.
          </li>
          <li>لو ما استخدمتش أي رصيد من الباقة، بيرجعلك <strong>المبلغ كامل</strong>.</li>
          <li>بعد الاسترجاع، الرصيد الباقي من الباقة دي بيتشال من حسابك.</li>
          <li>بعد الـ{days} يوم الرصيد مش بيترد كفلوس، لكنه بيفضل في حسابك من غير تاريخ انتهاء وتستخدمه وقت ما تحب.</li>
        </ul>
      </LegalSection>

      <LegalSection id="used" title="4. العملاء اللي اتسلّموا">
        <p>
          العميل اللي اتسلّملك ببيانات تواصل، والتحليلات اللي اتعملتله، مش بتترد، لأن الخدمة اتقدمت فعلًا ووصلتلك. ده بيشمل العميل حتى لو كان
          نشاطه أو منطقته مش بالظبط اللي كنت متوقعه، لأن الحملة بتجيب العملاء حسب الخطة اللي اخترتها وبتشوفها قبل ما تبدأ.
        </p>
      </LegalSection>

      <LegalSection id="errors" title="5. أخطاء من ناحيتنا: بنرجّعها دايمًا">
        <p>بغض النظر عن المدة أو الاستخدام، بنرجّعلك حقك كامل في الحالات دي:</p>
        <ul>
          <li>اتخصم منك المبلغ أكتر من مرة لنفس الطلب.</li>
          <li>دفعت والباقة ما اتفعلتش، ومقدرناش نفعّلها.</li>
          <li>اتحسب عليك عميل مكرر أو سجل غير صالح بسبب خطأ فني عندنا.</li>
        </ul>
        <p>حسب الحالة، بنرجّع الفلوس لوسيلة الدفع، أو بنرجّع الرصيد لحسابك لو إنت فضّلت كده.</p>
      </LegalSection>

      {replacementPlans.length ? (
        <LegalSection id="replacement" title={`6. ضمان استبدال الأرقام (${replacementPlans.join(" و")})`}>
          <p>لو باقتك فيها «استبدال أي رقم يطلع مش شغال»، وطلع رقم تليفون عميل اتسلّملك مش شغال:</p>
          <ul>
            <li>
              ابعتلنا من{" "}
              <Link href="/contact?topic=LEAD_REPLACEMENT" className={link}>
                صفحة التواصل
              </Link>{" "}
              واختار «استبدال رقم مش شغال»، واكتب اسم الحملة واسم العميل والرقم.
            </li>
            <li>بنراجع الطلب خلال <strong>{review} أيام عمل</strong>، ولو الرقم فعلًا مش شغال بنرجّعلك عميل في رصيدك تاخد بيه عميل تاني.</li>
            <li>الضمان على رقم التليفون بس، ومش بيشمل عميل رد ومش مهتم أو رقم شغال محدش رد عليه.</li>
          </ul>
        </LegalSection>
      ) : null}

      <LegalSection id="how" title="7. إزاي تطلب الاسترجاع؟">
        <ol>
          <li>
            ابعتلنا من{" "}
            <Link href="/contact?topic=PAYMENT_DISPUTE" className={link}>
              صفحة التواصل
            </Link>{" "}
            واختار «مشكلة في الدفع»
            {BUSINESS.whatsapp ? (
              <>
                ، أو على واتساب{" "}
                <a href={`https://wa.me/${BUSINESS.whatsapp.replace(/[^\d]/g, "")}`} target="_blank" rel="noopener noreferrer" dir="ltr" className={link}>
                  {BUSINESS.whatsapp}
                </a>
              </>
            ) : null}
            {BUSINESS.email ? <>، أو على الإيميل <a href={`mailto:${BUSINESS.email}`} dir="ltr" className={link}>{BUSINESS.email}</a></> : null}.
          </li>
          <li>اكتب رقم الطلب (موجود في صفحة «رصيدك والباقات» في حسابك) والإيميل المسجّل بيه، وسبب الطلب.</li>
          <li>بنراجع الطلب ونرد عليك خلال <strong>{review} أيام عمل</strong>، ومعاه المبلغ اللي هيرجعلك بالظبط.</li>
          <li>
            لو اتوافق على الاسترجاع، الفلوس بترجع <strong>لنفس وسيلة الدفع</strong> اللي دفعت بيها خلال {REFUND_TERMS.payoutBusinessDays}.
            تحويلات فودافون كاش بترجع لنفس المحفظة اللي حوّلت منها. ولو دفعت بكارت بنكي (لما يبقى متاح)، المدة بتعتمد على البنك المصدر للكارت.
          </li>
        </ol>
      </LegalSection>

      <LegalSection id="cancel" title="8. الإلغاء">
        <ul>
          <li>تقدر تلغي أي طلب شراء قبل ما تدفع؛ الطلب اللي مااتدفعش بيتلغي تلقائيًا بعد مدته.</li>
          <li>مفيش اشتراكات شهرية ولا تجديد تلقائي، فمفيش حاجة محتاج تلغيها علشان ماتتخصمش تاني.</li>
          <li>تقدر توقف أي حملة شغالة، والرصيد اللي ما اتستخدمش فيها بيرجع لحسابك.</li>
          <li>
            حذف الحساب مش بيعمل استرجاع تلقائي للرصيد. لو عندك رصيد ممكن يترد جوه مدة الـ{days} يوم، اطلب الاسترجاع الأول وبعدين احذف الحساب.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="disputes" title="9. الاعتراض على عملية دفع">
        <p>
          لو عندك أي مشكلة في عملية دفع، كلّمنا الأول: غالبًا بنحلها أسرع من الاعتراض عن طريق البنك. لو فتحت اعتراض (Chargeback) على عملية،
          ممكن نوقف الرصيد المرتبط بيها لحد ما الاعتراض يخلص.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="10. للتواصل">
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
