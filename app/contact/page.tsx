import type { Metadata, Viewport } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import { Clock, CreditCard, LifeBuoy, MessageCircle, Send, ShieldCheck, UserCheck } from "lucide-react"
import { PublicShell, Container, HeroBackdrop, Section, SectionHeading, Stage, StepFlow, textLink } from "@/components/public/sections"
import { buttonVariants } from "@/components/ui/button"
import { BUSINESS, digitsOnly } from "@/content/business"
import { FOUNDER } from "@/content/social-proof"
import { cn } from "@/components/public/cn"
import { ContactForm } from "./contact-form"
import { BusinessIdentity } from "@/components/public/business-identity"

const OPT_OUT_STEPS = [
  { title: "ابعت الطلب", body: "اختار موضوع «طلب إزالة بيانات نشاط تجاري (Opt-out)» واكتب تفاصيل النشاط.", icon: <Send /> },
  { title: "بنتأكد منك", body: "بنراجع الطلب، وممكن نتواصل معاك للتأكد إنك صاحب النشاط أو مفوّض عنه.", icon: <UserCheck /> },
  { title: "بنشيل البيانات", body: "النشاط بيتضاف لقائمة الحظر علشان مايظهرش في نتائج بحث جديدة، وبنشيل بياناته من التخزين في حدود القانون.", icon: <ShieldCheck /> },
]
const OPT_OUT_NOTE = "النسخ اللي اتصدّرت قبل كده عند مستخدمين مش تحت تحكمنا المباشر، بس سياستنا بتلزمهم يحترموا طلبات عدم التواصل."

const REASONS: { icon: ReactNode; title: string; body: string }[] = [
  { icon: <LifeBuoy />, title: "دعم فني", body: "مشكلة في حسابك أو في حملة أو تصدير." },
  { icon: <CreditCard />, title: "الدفع", body: "سؤال عن تحويل تحت المراجعة. ابعت رقم الطلب." },
  { icon: <ShieldCheck />, title: "الخصوصية والإزالة", body: "طلب إزالة بيانات نشاط تجاري أو سؤال عن بياناتك." },
]

export const metadata: Metadata = {
  title: "تواصل معانا",
  description: "اسأل، اطلب دعم، أو اطلب إزالة بيانات نشاطك التجاري من جوميكسو. واتساب أو الفورم.",
}

export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light" }

/**
 * Contact — WhatsApp first (a real number from content/business.ts, never a
 * placeholder), the form as the written channel, hours, and the opt-out steps.
 */
export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const topic = typeof sp.topic === "string" ? sp.topic.toUpperCase() : undefined
  const wa = BUSINESS.whatsapp ? `https://wa.me/${digitsOnly(BUSINESS.whatsapp)}` : null

  return (
    <PublicShell>
      <div className="relative isolate overflow-hidden bg-canvas">
        <HeroBackdrop />
        <Container className="py-12 md:py-16">
          <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
            <Stage className="p-6 sm:p-10 lg:h-full">
              <h1 className="font-display text-display font-bold text-white">عندك سؤال؟ اسأل.</h1>
              <p className="mt-4 max-w-[30rem] text-lead text-white/85">{wa ? "واتساب أسرع طريقة. ولو تحب تكتب، ابعت الفورم والرد هيوصلك على الإيميل." : "ابعت الفورم والرد هيوصلك على الإيميل."}</p>
              {wa ? (
                <div className="mt-8 rounded-2xl bg-card p-5 text-foreground shadow-xl sm:p-6">
                  <div className="flex items-center gap-4">
                    {FOUNDER.enabled && FOUNDER.photo ? <img src={FOUNDER.photo} alt="" width={72} height={72} className="size-[4.5rem] shrink-0 rounded-full object-cover ring-4 ring-accent" /> : null}
                    <div className="min-w-0">
                      <p className="font-display text-lg font-bold">{BUSINESS.ownerName ? `${BUSINESS.ownerName} بيرد بنفسه` : "واتساب"}</p>
                      <p className="mt-0.5 flex items-start gap-1.5 text-meta text-muted-foreground">
                        <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> {BUSINESS.hours}
                      </p>
                    </div>
                  </div>
                  <a href={wa} target="_blank" rel="noopener noreferrer" data-cta="contact-whatsapp" className={cn(buttonVariants({ size: "xl", block: true }), "mt-5")}>
                    <MessageCircle className="size-5" aria-hidden /> كلّمنا واتساب
                  </a>
                </div>
              ) : null}
              <ul className="mt-8 space-y-4">
                {REASONS.map((r) => (
                  <li key={r.title} className="flex items-start gap-3.5">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15 text-white [&_svg]:size-5">
                      {r.icon}
                    </span>
                    <div>
                      <p className="font-semibold text-white">{r.title}</p>
                      <p className="text-meta text-white/85">{r.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Stage>
            <div className="grid gap-5">
              <ContactForm initialTopic={topic} />
              <BusinessIdentity className="rounded-3xl p-6" />
            </div>
          </div>
        </Container>
      </div>

      <Section labelledBy="optout-title">
        <SectionHeading
          id="optout-title"
          eyebrow="إزالة البيانات"
          title="عايز تشيل بيانات نشاطك؟"
          lead={
            <>
              اعرف أكتر في{" "}
              <Link href="/privacy" className={textLink}>
                سياسة الخصوصية
              </Link>{" "}
              و
              <Link href="/acceptable-use" className={textLink}>
                سياسة الاستخدام المقبول
              </Link>
              .
            </>
          }
          center
        />
        <StepFlow steps={OPT_OUT_STEPS} />
        <p className="mx-auto mt-6 max-w-[44rem] text-center text-meta text-muted-foreground">{OPT_OUT_NOTE}</p>
      </Section>
    </PublicShell>
  )
}
