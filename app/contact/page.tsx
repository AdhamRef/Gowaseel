import type { Metadata } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import { CreditCard, LifeBuoy, Mail, ShieldCheck } from "lucide-react"
import { PublicShell, Container, Eyebrow, HeroBackdrop, SectionTexture, stepTileClass, textLink } from "@/components/public/sections"
import { HueDot, type Hue } from "@/components/kit"
import { ContactForm } from "./contact-form"
import { BusinessIdentity } from "@/components/public/business-identity"

const OPT_OUT_STEPS = [
  "اختار موضوع «طلب إزالة بيانات نشاط تجاري (Opt-out)» واكتب تفاصيل النشاط.",
  "بنراجع الطلب، وممكن نتواصل معاك للتأكد إنك صاحب النشاط أو مفوّض عنه.",
  "بعد التأكيد، النشاط بيتضاف لقائمة الحظر علشان مايظهرش في نتائج بحث جديدة، وبنشيل بياناته من التخزين في حدود القانون.",
  "النسخ اللي اتصدّرت قبل كده عند مستخدمين مش تحت تحكمنا المباشر، بس سياستنا بتلزمهم يحترموا طلبات عدم التواصل.",
]

const REASONS: { hue: Hue; icon: ReactNode; title: string; body: string }[] = [
  { hue: "blue", icon: <LifeBuoy />, title: "دعم فني", body: "مشكلة في حسابك أو في بحث أو تصدير." },
  { hue: "coral", icon: <CreditCard />, title: "الدفع", body: "سؤال عن طلب شحن أو تحويل تحت المراجعة." },
  { hue: "emerald", icon: <ShieldCheck />, title: "الخصوصية والإزالة", body: "طلب إزالة بيانات نشاط تجاري أو سؤال عن بياناتك." },
]

export const metadata: Metadata = {
  title: "تواصل معانا | جوميكسو",
  description: "اسأل، اطلب دعم، أو اطلب إزالة بيانات نشاطك التجاري من جوميكسو.",
}

export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const topic = typeof sp.topic === "string" ? sp.topic.toUpperCase() : undefined

  return (
    <PublicShell>
      <div className="relative isolate overflow-hidden border-b border-border bg-cream">
        <HeroBackdrop />
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div className="animate-fade-up">
            <Eyebrow>تواصل</Eyebrow>
            <h1 className="mt-3 text-4xl font-bold leading-[1.15] tracking-tight text-foreground sm:text-[3.25rem] sm:leading-[1.1]">تواصل معانا</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              عندك سؤال، مشكلة في حسابك أو في دفعة، أو عايز تشيل بيانات نشاطك؟ ابعتلنا والرد هيكون على الإيميل. الرسايل بيراجعها فريقنا
              يدويًا، فممكن الرد ياخد وقت.
            </p>

            <ul className="mt-8 space-y-4">
              {REASONS.map((r) => (
                <li key={r.title} className="flex items-start gap-3">
                  <HueDot hue={r.hue} icon={r.icon} />
                  <div>
                    <p className="text-[0.9375rem] font-semibold text-foreground">{r.title}</p>
                    <p className="text-sm leading-6 text-muted-foreground">{r.body}</p>
                  </div>
                </li>
              ))}
              <li className="flex items-start gap-3">
                <HueDot hue="slate" icon={<Mail />} />
                <div>
                  <p className="text-[0.9375rem] font-semibold text-foreground">الرد على الإيميل</p>
                  <p className="text-sm leading-6 text-muted-foreground">اكتب إيميل صحيح في الفورم علشان نقدر نرد عليك.</p>
                </div>
              </li>
            </ul>
            <BusinessIdentity className="mt-8" />
          </div>
          <ContactForm initialTopic={topic} />
        </Container>
      </div>

      <section aria-labelledby="optout-title" className="relative isolate overflow-hidden bg-mk-navy py-20 sm:py-28">
        <SectionTexture variant="dots" />
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16">
            <div>
              <Eyebrow>Opt-out</Eyebrow>
              <h2 id="optout-title" className="mt-3 text-[1.75rem] font-bold leading-[1.2] tracking-tight text-foreground sm:text-[2.25rem]">
                طلبات إزالة بيانات الأنشطة التجارية
              </h2>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">
                اعرف أكتر في{" "}
                <Link href="/privacy" className={textLink}>
                  سياسة الخصوصية
                </Link>{" "}
                و
                <Link href="/acceptable-use" className={textLink}>
                  سياسة الاستخدام المقبول
                </Link>
                .
              </p>
            </div>
            <ol className="grid gap-4 sm:grid-cols-2">
              {OPT_OUT_STEPS.map((t, i) => (
                <li key={i} className="card-sheen rounded-xl border border-white/[0.07] bg-card p-5">
                  <span className={stepTileClass(i)}>{i + 1}</span>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{t}</p>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>
    </PublicShell>
  )
}
