import type { Metadata, Viewport } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import { Clock, CreditCard, LifeBuoy, MessageCircle, ShieldCheck } from "lucide-react"
import { PublicShell, Container, Eyebrow, HeroBackdrop, stepTileClass, textLink } from "@/components/public/sections"
import { IconTile } from "@/components/public/landing/ui"
import { buttonVariants } from "@/components/ui/button"
import { BUSINESS, digitsOnly } from "@/content/business"
import { FOUNDER } from "@/content/social-proof"
import { cn } from "@/components/public/cn"
import { ContactForm } from "./contact-form"
import { BusinessIdentity } from "@/components/public/business-identity"

const OPT_OUT_STEPS = [
  "اختار موضوع «طلب إزالة بيانات نشاط تجاري (Opt-out)» واكتب تفاصيل النشاط.",
  "بنراجع الطلب، وممكن نتواصل معاك للتأكد إنك صاحب النشاط أو مفوّض عنه.",
  "بعد التأكيد، النشاط بيتضاف لقائمة الحظر علشان مايظهرش في نتائج بحث جديدة، وبنشيل بياناته من التخزين في حدود القانون.",
  "النسخ اللي اتصدّرت قبل كده عند مستخدمين مش تحت تحكمنا المباشر، بس سياستنا بتلزمهم يحترموا طلبات عدم التواصل.",
]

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
      <div className="relative isolate overflow-hidden border-b bg-canvas">
        <HeroBackdrop />
        <Container className="grid gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <Eyebrow>تواصل</Eyebrow>
            <h1 className="mt-3 font-display text-display font-bold text-foreground">تواصل معانا</h1>
            <p className="mt-5 max-w-[36rem] text-lead text-muted-foreground">
              عندك سؤال قبل ما تبدأ، مشكلة في حسابك أو في تحويل، أو عايز تشيل بيانات نشاطك؟ أسرع طريقة واتساب، أو ابعت الفورم ونرد عليك على
              الإيميل.
            </p>

            {wa ? (
              <div className="mt-8 flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-card sm:flex-row sm:items-center">
                {FOUNDER.enabled && FOUNDER.photo ? (
                  <img src={FOUNDER.photo} alt="" width={56} height={56} className="size-14 shrink-0 rounded-full object-cover ring-4 ring-accent" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">{BUSINESS.ownerName ? `${BUSINESS.ownerName} بيرد بنفسه` : "واتساب"}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-meta text-muted-foreground">
                    <Clock className="size-4 shrink-0" aria-hidden /> {BUSINESS.hours}
                  </p>
                </div>
                <a href={wa} target="_blank" rel="noopener noreferrer" data-cta="contact-whatsapp" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "shrink-0")}>
                  <MessageCircle className="size-5" aria-hidden /> كلّمنا واتساب
                </a>
              </div>
            ) : null}

            <ul className="mt-8 space-y-4">
              {REASONS.map((r) => (
                <li key={r.title} className="flex items-start gap-3">
                  <IconTile>{r.icon}</IconTile>
                  <div>
                    <p className="font-semibold text-foreground">{r.title}</p>
                    <p className="text-meta text-muted-foreground">{r.body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <BusinessIdentity className="mt-8" />
          </div>
          <ContactForm initialTopic={topic} />
        </Container>
      </div>

      <section aria-labelledby="optout-title" className="bg-background py-16 md:py-24">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16">
            <div>
              <Eyebrow>إزالة البيانات</Eyebrow>
              <h2 id="optout-title" className="mt-3 font-display text-h1 font-bold text-foreground">
                طلبات إزالة بيانات الأنشطة التجارية
              </h2>
              <p className="mt-4 text-body text-muted-foreground">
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
                <li key={i} className="rounded-xl border bg-card p-5 shadow-card">
                  <span aria-hidden className={stepTileClass(i)}>
                    {i + 1}
                  </span>
                  <p className="mt-3 text-body text-muted-foreground">{t}</p>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>
    </PublicShell>
  )
}
