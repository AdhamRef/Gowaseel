import type { Metadata, Viewport } from "next"
import Link from "next/link"
import { Lightbulb, Target, BookOpenCheck, MessageSquareText, Building2, Phone, Clock, Info } from "lucide-react"
import { PublicShell, SplitHero, Section, SectionHeading, CtaLink, CtaBand, FaqSection, NoteBox, BenefitGrid, StepFlow, Forward, textLink } from "@/components/public/sections"
import { StatementCard, StatementLine } from "@/components/kit/statement"
import { ExampleNote } from "@/components/public/landing/ui"
import { getPublicCapabilities } from "@/server/public/capabilities"
import { maskRef } from "@/lib/mask"

// The free-preview line depends on live capabilities.
export const dynamic = "force-dynamic"

export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light" }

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
  { icon: <Building2 />, title: "النشاط", body: "اسم النشاط وتصنيفه ومنطقته." },
  { icon: <Phone />, title: "وسيلة تواصل", body: "وسيلة تواصل عامة للنشاط لو متاحة (زي تليفون النشاط أو موقعه)." },
  { icon: <Clock />, title: "المصدر وتاريخ الجمع", body: "مصدر البيانات والتاريخ اللي جمعناها فيه." },
  { icon: <Info />, title: "الناقص بوضوح", body: "توضيح للحقول الناقصة بدل ما نخمّنها." },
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

/** Illustrative lines (generic kinds, masked): what a result looks like. «مثال توضيحي». */
const SAMPLE = [
  { name: "عيادة أسنان د. ه••••", sub: "عيادات · المعادي، القاهرة", phone: "015 •••• ••27", channels: ["phone", "website", "maps"] as const },
  { name: "مكتب هندسي م••••", sub: "مكاتب هندسية · التجمع، القاهرة", phone: "010 •••• ••63", channels: ["phone", "maps"] as const },
  { name: "مطعم الن••••", sub: "مطاعم · الدقي، الجيزة", phone: "012 •••• ••19", channels: ["phone", "whatsapp", "maps"] as const },
]

/** For individuals (students, graduates, freelancers): discovery, not a job board. Direction B, one navy band. */
export default async function ForIndividualsPage() {
  const caps = await getPublicCapabilities()
  return (
    <PublicShell>
      <SplitHero
        eyebrow="للطلبة والخريجين والفريلانسرز — بدوّر على فرص"
        title={
          <>
            من مهارتك لجهات تقدر تتواصل معاها <span className="text-primary">باحترافية</span>
          </>
        }
        lead="جوميكسو بيساعدك تكتشف شركات وجهات في مصر ممكن تكون مناسبة لمهارتك — علشان تبحث عنها وتتواصل معاها بخصوص تدريب أو شغل أو مشروع، بشكل محترم ومدروس."
        actions={
          <CtaLink href="/auth/signup?callbackUrl=%2Fonboarding" dataCta="individuals-hero">
            اعمل حسابك ببلاش <Forward className="size-5" />
          </CtaLink>
        }
        note="مش موقع وظايف — أداة اكتشاف وبحث"
        visual={
          <figure className="mx-auto w-full max-w-[30rem]">
            <StatementCard title="جهات · حسب مهارتك ومنطقتك" meta="كل سطر = جهة واحدة بمصدرها وتاريخ جلبها" reference={maskRef("2610")} className="shadow-lg">
              {SAMPLE.map((s) => (
                <StatementLine key={s.name} name={s.name} sub={s.sub} source="بيانات أعمال عامة" date="اتجاب النهارده" channels={[...s.channels]} phone={s.phone} />
              ))}
            </StatementCard>
            <ExampleNote className="mt-3 text-center" />
          </figure>
        }
      />

      <Section labelledBy="warn-title" className="py-10 md:py-12">
        <div className="rounded-lg border-s-4 border-warning bg-warning-soft px-5 py-4 text-warning-ink">
          <div>
            <h2 id="warn-title" className="font-semibold">
              اكتشاف الشركة مش معناه إن عندها وظيفة فاضية
            </h2>
            <p className="mt-1 text-body">
              جوميكسو مش موقع وظايف ومش بيعرض إعلانات توظيف. النتائج قائمة بأنشطة تجارية موجودة في منطقة وتصنيف معين — وأي فرصة
              بتيجي من بحثك وتواصلك المهني إنت.
            </p>
          </div>
        </div>
      </Section>

      <Section labelledBy="data-title" className="pt-4 md:pt-6">
        <SectionHeading id="data-title" eyebrow="في كل نتيجة" title="هتلاقي إيه في النتايج؟" />
        <BenefitGrid items={RESULT_FIELDS} cols={4} />
        <div className="mt-6">
          <NoteBox>
            مش كل نشاط ليه موقع أو إيميل، والتغطية بتختلف من منطقة لمنطقة.{" "}
            {caps.trial ? `الحساب الجديد فيه معاينة ببلاش لأول ${caps.trialSize} نتيجة ببيانات مخفية جزئيًا، وبعدها ` : ""}
            مش بيتخصم من رصيدك غير كل نتيجة توصلك.{" "}
            <Link href="/pricing" className={textLink}>
              تفاصيل الأسعار
            </Link>
          </NoteBox>
        </div>
      </Section>

      <Section labelledBy="path-title" tone="cream">
        <SectionHeading id="path-title" eyebrow="إزاي بيشتغل" title="الطريق خطوة بخطوة" lead="المنصة بتساعدك في خطوة الاكتشاف. الباقي محتاج تفكير وشغل منك — وده اللي بيفرّق." />
        <StepFlow
          steps={PATH.map((p, i) => ({
            ...p,
            icon: PATH_ICONS[i],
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

      <CtaBand id="ind-cta" title="ابدأ من مهارتك النهارده" lead={caps.trial ? "اعمل حسابك ببلاش وجرّب المعاينة، وشوف الجهات اللي ممكن تناسبك." : "اعمل حسابك ببلاش، وشوف الجهات اللي ممكن تناسبك."}>
        <CtaLink href="/auth/signup?callbackUrl=%2Fonboarding" dataCta="individuals-final" className="w-full sm:w-auto">
          اعمل حسابك ببلاش <Forward className="size-5" />
        </CtaLink>
      </CtaBand>
    </PublicShell>
  )
}
