import type { Metadata } from "next"
import Link from "next/link"
import { Lightbulb, Target, BookOpenCheck, MessageSquareText, AlertTriangle, Building2, Phone, Clock, Info } from "lucide-react"
import { PublicShell, SplitHero, Section, SectionHeading, CtaLink, CtaBand, FaqSection, NoteBox, BenefitGrid, StepFlow, textLink } from "@/components/public/sections"
import { ProductPreview } from "@/components/public/product-preview"
import { HueDot } from "@/components/kit"

export const metadata: Metadata = {
  title: "جوميكسو للأفراد | اكتشف جهات مناسبة لمهارتك",
  description:
    "للطلبة والخريجين والفريلانسرز: اكتشف شركات وجهات مناسبة لمهارتك في مصر، ابحث عنها باحترافية، واتواصل معاها بشكل محترم. الاكتشاف مش معناه إن في وظيفة فاضية.",
}

const PATH = [
  {
    title: "ابدأ من مهارتك",
    body: "حدّد إنت بتعرف تعمل إيه بالظبط، ولمين المهارة دي مفيدة. «مصمم» كلمة عامة؛ «بصمم منيوهات وسوشيال للمطاعم» نقطة بداية أوضح.",
  },
  {
    title: "اختار الجهات المستهدفة",
    body: "استخدم جوميكسو تدوّر على أنشطة في تصنيف ومنطقة مناسبين ليك — مثلًا عيادات في المعادي أو مكاتب هندسية في التجمع.",
  },
  {
    title: "ابحث عن كل جهة باحترافية",
    body: "قبل ما تتواصل: شوف موقعهم وصفحاتهم، افهم بيعملوا إيه، وفكّر ممكن تفيدهم في إيه. السجل في جوميكسو نقطة بداية، مش نهاية البحث.",
  },
  {
    title: "اتواصل بشكل محترم ومحدد",
    body: "رسالة واحدة مخصصة أحسن من مية رسالة منسوخة. عرّف نفسك، قول ليه اخترتهم، واسأل سؤال واضح. ولو حد قال لأ أو طلب ماتتواصلش تاني — احترم ده.",
  },
]

const PATH_ICONS = [<Lightbulb key="a" />, <Target key="b" />, <BookOpenCheck key="c" />, <MessageSquareText key="d" />]

const RESULT_FIELDS = [
  { icon: <Building2 />, hue: "blue" as const, title: "النشاط", body: "اسم النشاط وتصنيفه ومنطقته." },
  { icon: <Phone />, hue: "amber" as const, title: "وسيلة تواصل", body: "وسيلة تواصل عامة للنشاط لو متاحة (زي تليفون النشاط أو موقعه)." },
  { icon: <Clock />, hue: "violet" as const, title: "المصدر والحداثة", body: "مصدر البيانات وتاريخ آخر تحديث." },
  { icon: <Info />, hue: "slate" as const, title: "الناقص بوضوح", body: "توضيح للحقول الناقصة بدل ما نخمّنها." },
]

const FAQ_ITEMS = [
  {
    q: "لو لقيت شركة على جوميكسو، يبقى عندها وظيفة؟",
    a: "لأ. اكتشاف الشركة مش معناه إن عندها وظيفة فاضية أو تدريب أو مشروع. إحنا بنساعدك تلاقي جهات ممكن تكون مناسبة، وإنت اللي بتبحث وتسأل بشكل مهني.",
  },
  {
    q: "هل بتضمنوا إني ألاقي شغل؟",
    a: "لأ، مفيش أي ضمان لوظيفة أو عميل أو رد. اللي بنقدمه أداة اكتشاف وبحث، والنتيجة بتعتمد على مهارتك وطريقة تواصلك والسوق.",
  },
  {
    q: "أقدر أبعت نفس الرسالة لكل الشركات اللي طلعت؟",
    a: "ماننصحش بكده، وده كمان ضد سياسة الاستخدام المقبول لو بقى إرسال جماعي غير مرغوب. الرسايل المخصصة بتفرق جدًا، وبتحافظ على سمعتك.",
  },
]

export default function ForIndividualsPage() {
  return (
    <PublicShell>
      <SplitHero
        eyebrow="للطلبة والخريجين والفريلانسرز — بدوّر على فرص"
        title={
          <>
            من مهارتك لجهات تقدر تتواصل معاها <span className="marker">باحترافية</span>
          </>
        }
        lead="جوميكسو بيساعدك تكتشف شركات وجهات في مصر ممكن تكون مناسبة لمهارتك — علشان تبحث عنها وتتواصل معاها بخصوص تدريب أو شغل أو مشروع، بشكل محترم ومدروس."
        actions={
          <CtaLink href="/auth/signup?callbackUrl=%2Fonboarding">ابدأ مجانًا</CtaLink>
        }
        note="مش موقع وظايف — أداة اكتشاف وبحث"
        visual={<ProductPreview preset="individuals" compact />}
      />

      <Section labelledBy="warn-title" className="py-10 sm:py-14">
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-5 text-amber-100 sm:p-6">
          <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-amber-300" aria-hidden />
          <div>
            <h2 id="warn-title" className="text-[0.9375rem] font-semibold">
              اكتشاف الشركة مش معناه إن عندها وظيفة فاضية
            </h2>
            <p className="mt-1 text-sm leading-7">
              جوميكسو مش موقع وظايف ومش بيعرض إعلانات توظيف. النتائج قائمة بأنشطة تجارية موجودة في منطقة وتصنيف معين — وأي فرصة
              بتيجي من بحثك وتواصلك المهني إنت.
            </p>
          </div>
        </div>
      </Section>

      <Section labelledBy="data-title" className="pt-0 sm:pt-0">
        <SectionHeading id="data-title" eyebrow="في كل نتيجة" title="هتلاقي إيه في النتايج؟" />
        <BenefitGrid items={RESULT_FIELDS} cols={4} />
        <div className="mt-6">
          <NoteBox>
            مش كل نشاط ليه موقع أو إيميل، والتغطية بتختلف من منطقة لمنطقة. الحساب الجديد فيه عدد محدود من المعاينات المجانية ببيانات
            مخفية جزئيًا، وبعدها بتدفع كريدت على كل سجل مؤهل اتسلّملك.{" "}
            <Link href="/pricing" className={textLink}>
              تفاصيل الأسعار
            </Link>
          </NoteBox>
        </div>
      </Section>

      <Section labelledBy="path-title" tone="cream" texture="dots">
        <SectionHeading id="path-title" eyebrow="إزاي بيشتغل" title="الطريق خطوة بخطوة" lead="المنصة بتساعدك في خطوة الاكتشاف. الباقي محتاج تفكير وشغل منك — وده اللي بيفرّق." />
        <StepFlow
          steps={PATH.map((p, i) => ({
            ...p,
            icon: <HueDot hue={(["amber", "blue", "violet", "emerald"] as const)[i]} icon={PATH_ICONS[i]} />,
          }))}
        />
      </Section>

      <FaqSection
        id="faq-title"
        items={FAQ_ITEMS}
        lead={
          <>
            قبل ما تتواصل مع أي جهة، اقرا{" "}
            <Link href="/acceptable-use" className={textLink}>
              سياسة الاستخدام المقبول
            </Link>
            .
          </>
        }
      />

      <CtaBand id="ind-cta" title="ابدأ من مهارتك النهارده" lead="اعمل حساب مجاني وجرّب المعاينات، وشوف الجهات اللي ممكن تناسبك.">
        <CtaLink href="/auth/signup?callbackUrl=%2Fonboarding" className="shadow-[0_12px_32px_-12px_rgba(59,103,214,0.85)]">
          ابدأ بحساب مجاني
        </CtaLink>
      </CtaBand>
    </PublicShell>
  )
}
