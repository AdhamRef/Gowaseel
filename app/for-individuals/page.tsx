import type { Metadata, Viewport } from "next"
import Link from "next/link"
import { BookOpenCheck, Building2, Clock, Info, Lightbulb, MapPin, MessageCircle, MessageSquareText, Phone, Target } from "lucide-react"
import { PublicShell, SplitHero, Section, SectionHeading, CtaLink, CtaBand, FaqSection, BenefitGrid, Stage, StepFlow, Forward, textLink } from "@/components/public/sections"
import { ExampleNote } from "@/components/public/landing/ui"
import { cn } from "@/components/public/cn"
import { getPublicCapabilities } from "@/server/public/capabilities"

// The free-preview line depends on live capabilities.
export const dynamic = "force-dynamic"

export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light" }

export const metadata: Metadata = {
  title: "جوميكسو للأفراد | اكتشف جهات مناسبة لمهارتك",
  description:
    "للطلبة والخريجين والفريلانسرز: اكتشف شركات وجهات مناسبة لمهارتك في مصر، ابحث عنها باحترافية، واتواصل معاها بشكل محترم. الاكتشاف مش معناه إن في وظيفة فاضية.",
}

const PATH = [
  { title: "ابدأ من مهارتك", body: "إيه اللي بتعرف تعمله، ولمين مفيد؟ كل ما تحدد أكتر، تلاقي جهات أنسب.", icon: <Lightbulb /> },
  { title: "اختار النوع والمنطقة", body: "جوميكسو يجمعلك الجهات اللي بتطابق اختيارك.", icon: <Target /> },
  { title: "اعرف عن كل جهة", body: "شوف موقعهم وصفحاتهم، وفكّر تفيدهم في إيه.", icon: <BookOpenCheck /> },
  { title: "ابعت رسالة ليهم هم", body: "عرّف نفسك، قول ليه اخترتهم، واسأل سؤال واضح. ولو حد قال لأ، احترم ده.", icon: <MessageSquareText /> },
]

const RESULT_FIELDS = [
  { icon: <Building2 />, title: "مين هم", body: "اسم النشاط ونوعه ومنطقته." },
  { icon: <Phone />, title: "إزاي توصلهم", body: "وسيلة تواصل عامة لو متاحة، زي التليفون أو الموقع." },
  { icon: <Clock />, title: "البيانات منين", body: "المصدر، والتاريخ اللي جمعناها فيه." },
  { icon: <Info />, title: "إيه الناقص", body: "بنقولك الناقص بوضوح، من غير تخمين." },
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

const SIGNUP = "/auth/signup?callbackUrl=%2Fonboarding"
const PHONES = ["010 •••• ••63", "012 •••• ••19", "015 •••• ••27"]

/** Skill in, matching places out. Neutral on purpose: no trade is named before the visitor picks one. */
function SkillVisual() {
  return (
    <figure>
      <Stage className="px-4 py-10 sm:px-10 sm:py-12">
        <div aria-hidden className="mx-auto max-w-[24rem]">
          <div className="scene-rise mx-auto flex w-fit items-center gap-2.5 rounded-full bg-white py-2 pe-5 ps-2 font-display font-bold text-foreground shadow-xl">
            <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
              <Lightbulb className="size-5" />
            </span>
            مهارتك
          </div>
          <span className="mx-auto block h-8 w-px bg-white/50" />
          <div className="scene-rise divide-y overflow-hidden rounded-2xl bg-card text-foreground shadow-xl">
            {PHONES.map((n, i) => (
              <span key={n} className="flex h-[4.25rem] items-center gap-3 px-4">
                <span className="grid size-10 place-items-center rounded-lg bg-accent text-primary">
                  <Building2 className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-6">جهة {i + 1}</span>
                  <bdi dir="ltr" className="num block whitespace-nowrap text-xs text-muted-foreground rtl:text-right">
                    {n}
                  </bdi>
                </span>
                <span className="flex gap-1.5 text-primary">
                  {[Phone, MessageCircle, MapPin].map((I, k) => (
                    <span key={k} className={cn("grid size-8 place-items-center rounded-lg bg-accent", k === 2 && "max-sm:hidden")}>
                      <I className="size-4" />
                    </span>
                  ))}
                </span>
              </span>
            ))}
          </div>
        </div>
      </Stage>
      <ExampleNote className="mt-3 text-center" />
    </figure>
  )
}

/** For individuals (students, graduates, freelancers): discovery, not a job board. */
export default async function ForIndividualsPage() {
  const caps = await getPublicCapabilities()
  return (
    <PublicShell>
      <SplitHero
        eyebrow="للطلبة والخريجين والفريلانسرز"
        title={
          <>
            عندك مهارة؟ <span className="text-primary">اعرف تكلّم مين.</span>
          </>
        }
        lead="جوميكسو يجمعلك جهات في مصر ممكن تناسب مهارتك، عشان تكلّمهم عن تدريب أو شغل أو مشروع."
        actions={
          <CtaLink href={SIGNUP} dataCta="individuals-hero">
            اعمل حسابك ببلاش <Forward className="size-5" />
          </CtaLink>
        }
        note="مش موقع وظايف. أداة بتكتشف بيها الجهات."
        visual={<SkillVisual />}
      />

      <Section labelledBy="path-title">
        <SectionHeading id="path-title" eyebrow="إزاي بيشتغل" title="من مهارتك لأول رسالة" lead="جوميكسو بيوصلك للجهات. وطريقة كلامك هي اللي بتفرّق." center />
        <StepFlow steps={PATH} />
      </Section>

      <Section labelledBy="data-title" tone="cream">
        <SectionHeading id="data-title" eyebrow="في كل نتيجة" title="هتعرف إيه عن كل جهة؟" center />
        <BenefitGrid items={RESULT_FIELDS} cols={4} />
        <p className="mx-auto mt-8 max-w-[44rem] text-center text-body text-muted-foreground">
          مش كل نشاط ليه موقع أو إيميل، والتغطية بتختلف من منطقة لمنطقة.{" "}
          {caps.trial ? `الحساب الجديد فيه معاينة ببلاش لأول ${caps.trialSize} نتيجة ببيانات مخفية جزئيًا، وبعدها ` : ""}
          مش بيتخصم من رصيدك غير كل نتيجة توصلك.{" "}
          <Link href="/pricing" className={textLink}>
            تفاصيل الأسعار
          </Link>
        </p>
        <div role="note" className="mx-auto mt-8 flex max-w-[44rem] items-start gap-4 rounded-3xl bg-warning-soft p-6 text-warning-ink">
          <Info aria-hidden className="mt-1 size-6 shrink-0" />
          <div>
            <h3 className="font-display text-lg font-bold">لقيت شركة؟ ده مش معناه إن عندها وظيفة فاضية</h3>
            <p className="mt-1 text-body">جوميكسو مش بيعرض إعلانات توظيف. الفرصة بتيجي من بحثك وتواصلك إنت.</p>
          </div>
        </div>
      </Section>

      <FaqSection
        id="faq-title"
        tone="white"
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
        <CtaLink href={SIGNUP} dataCta="individuals-final" className="w-full sm:w-auto">
          اعمل حسابك ببلاش <Forward className="size-5" />
        </CtaLink>
      </CtaBand>
    </PublicShell>
  )
}
