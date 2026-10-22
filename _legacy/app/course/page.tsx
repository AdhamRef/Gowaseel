import type { Metadata } from "next"
import Link from "next/link"
import { BookOpen, Clock, Lock, PlayCircle, Coins, GraduationCap, Route, UserRound } from "lucide-react"
import { PublicShell, PageHero, Section, SectionHeading, CtaLink, CtaBand, FaqSection, Container, Eyebrow, HeroBackdrop, NoteBox, stepTileClass, textLink } from "@/components/public/sections"
import { HueDot } from "@/components/kit"
import { getCourseOverview, DEFAULT_COURSE_SLUG } from "@/server/course/service"
import { getSessionUser } from "@/server/http"
import { formatEgp, formatNumber } from "@/lib/client/format"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "كورس «من المهارة للفرصة» | جو واصل",
  description:
    "كورس عملي بالعامية المصرية: من المهارة للتموضع للاكتشاف والبحث والتواصل والمتابعة لحد الفرصة. فيه مسار للتوظيف ومسار للفريلانس والبيزنس. مفيش ضمان وظيفة.",
}

const TRACK_LABELS: Record<string, string> = {
  COMMON: "مشترك",
  EMPLOYMENT: "مسار التوظيف",
  FREELANCE_BUSINESS: "مسار الفريلانس والبيزنس",
}

const TRACK_STYLES: Record<string, string> = {
  COMMON: "bg-[#f1f1ef] text-[#4d4d49]",
  EMPLOYMENT: "bg-[#e6f0fe] text-[#1d4ed8]",
  FREELANCE_BUSINESS: "bg-[#f1e9fe] text-[#6d28d9]",
}

const JOURNEY = ["المهارة", "التموضع", "الاكتشاف", "البحث", "التواصل", "المحادثة", "العرض", "المتابعة", "الفرصة"]

const soonTag = "rounded-full bg-[#fdf3dc] px-2 py-0.5 text-[0.6875rem] font-semibold text-[#94590b]"

type Overview = Awaited<ReturnType<typeof getCourseOverview>>

async function load(): Promise<{ data: Overview | null; signedIn: boolean; failed: boolean }> {
  let userId: string | null = null
  try {
    const user = await getSessionUser()
    userId = user?.id ?? null
  } catch {
    userId = null
  }
  try {
    const data = await getCourseOverview(DEFAULT_COURSE_SLUG, userId)
    return { data, signedIn: !!userId, failed: false }
  } catch (e) {
    const code = (e as { code?: string } | null)?.code
    return { data: null, signedIn: !!userId, failed: code !== "NOT_FOUND" }
  }
}

export default async function CoursePage() {
  const { data, signedIn, failed } = await load()
  const ctaHref = signedIn ? "/dashboard/course" : "/auth/signup?callbackUrl=/dashboard/course"

  if (!data) {
    return (
      <PublicShell>
        <PageHero
          eyebrow="كورس «من المهارة للفرصة»"
          title="الكورس هيتاح قريبًا"
          lead={
            failed
              ? "مش قادرين نحمّل تفاصيل الكورس دلوقتي. جرّب تاني بعد شوية."
              : "بنجهّز محتوى الكورس. أول ما يتنشر هتلاقي هنا المنهج والسعر وطريقة الاشتراك."
          }
        >
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <CtaLink href="/for-individuals">اعرف إزاي جو واصل بيساعد الأفراد</CtaLink>
            <CtaLink href="/contact" variant="outline">
              تواصل معانا
            </CtaLink>
          </div>
        </PageHero>
      </PublicShell>
    )
  }

  const { course, modules, enrolled } = data
  const lessonCount = modules.reduce((n, m) => n + m.lessons.length, 0)

  const faq = [
    { q: "هل في ضمان وظيفة؟", a: "لأ. الكورس بيعلّمك طريقة وخطوات عملية، لكن مفيش ضمان لوظيفة أو عميل أو دخل. النتيجة بتعتمد على مهارتك وشغلك والسوق." },
    {
      q: "لازم أشترك في جو واصل أو أشتري كريدت علشان أستفيد من الكورس؟",
      a: "لأ. الكورس مفيد لوحده، وتقدر تطبّق اللي فيه بأي أداة أو بالبحث اليدوي. مش محتاج تشتري كريدت تاني علشان تكمّله.",
    },
    ...(course.includedCredits > 0
      ? [
          {
            q: "إيه حكاية الكريدت اللي مع الكورس؟",
            a: `بعد ما طلب الكورس يتراجع ويتفعّل، بيتضاف لحسابك ${formatNumber(course.includedCredits)} كريدت تجربة تستخدمهم على جو واصل لو حبيت. دي إضافة مش شرط.`,
          },
        ]
      : []),
    {
      q: "الدفع إزاي؟",
      a: "بتحويل فودافون كاش يدوي من صفحة الكورس في حسابك: بتحوّل المبلغ وترفع سكرين شوت للتحويل، وفريقنا بيراجع التحويل قبل التفعيل. التفعيل مش فوري.",
    },
    { q: "في دروس لسه مانزلتش؟", a: "أيوه، الدروس المكتوب جنبها «قريبًا» لسه بتتجهّز، وهتتاح لك أول ما تتنشر لو مشترك." },
  ]

  const ctaLabel = enrolled ? "كمّل الكورس" : signedIn ? "اشترك من حسابك" : "اعمل حساب واشترك"

  return (
    <PublicShell>
      {/* Hero: copy + price card */}
      <div className="relative isolate overflow-hidden border-b border-border bg-cream">
        <HeroBackdrop />
        <Container className="grid items-start gap-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
          <div className="animate-fade-up">
            <Eyebrow>كورس جو واصل</Eyebrow>
            <h1 className="mt-3 text-4xl font-bold leading-[1.15] tracking-tight text-foreground sm:text-[3.25rem] sm:leading-[1.1]">{course.title}</h1>
            {course.subtitle ? <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{course.subtitle}</p> : null}
            <ol aria-label="مراحل الكورس" className="mt-8 flex flex-wrap gap-2">
              {JOURNEY.map((step, i) => (
                <li
                  key={step}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-full border bg-white px-3 text-[0.8125rem] font-medium ${i === JOURNEY.length - 1 ? "border-foreground bg-foreground text-white" : "border-border text-foreground/80 shadow-[0_1px_2px_rgba(24,24,27,0.04)]"}`}
                >
                  <span className={`text-[0.6875rem] tabular-nums ${i === JOURNEY.length - 1 ? "text-white/60" : "text-[#9b9b96]"}`}>{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <aside aria-label="سعر الكورس والاشتراك" className="border-gradient rounded-xl bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_30px_64px_-30px_rgba(16,24,40,0.26)] sm:p-7">
            <p className="text-[0.8125rem] font-medium text-muted-foreground">السعر</p>
            <p className="mt-2 text-4xl font-bold leading-none tracking-tight text-foreground tabular-nums">{formatEgp(course.priceMinor)}</p>
            <CtaLink href={ctaHref} className="mt-6 w-full">
              <GraduationCap className="h-4 w-4" aria-hidden />
              {ctaLabel}
            </CtaLink>
            <CtaLink href="#syllabus" variant="outline" className="mt-2 w-full">
              شوف المنهج
            </CtaLink>
            <ul className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
              {lessonCount ? (
                <li className="flex items-center gap-2.5 text-foreground">
                  <HueDot hue="blue" icon={<BookOpen />} size="sm" />
                  {formatNumber(modules.length)} وحدة · {formatNumber(lessonCount)} درس
                </li>
              ) : null}
              <li className="flex items-center gap-2.5 text-foreground">
                <HueDot hue="violet" icon={<Route />} size="sm" />
                مسار للتوظيف ومسار للفريلانس والبيزنس
              </li>
              {course.includedCredits > 0 ? (
                <li className="flex items-center gap-2.5 text-foreground">
                  <HueDot hue="coral" icon={<Coins />} size="sm" />
                  بيشمل {formatNumber(course.includedCredits)} كريدت تجربة بعد تفعيل الطلب
                </li>
              ) : null}
            </ul>
            {!enrolled ? (
              <p className="mt-5 rounded-md bg-cream px-3 py-2 text-xs leading-5 text-muted-foreground">
                {course.checkoutEnabled
                  ? "الدفع بفودافون كاش والتفعيل بعد مراجعة يدوية للتحويل — مش فوري."
                  : "الاشتراك في الكورس متوقف مؤقتًا. تقدر تعمل حساب وتتابع، أو تتواصل معانا."}
              </p>
            ) : null}
          </aside>
        </Container>
      </div>

      {course.description ? (
        <Section labelledBy="about-title">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
            <h2 id="about-title" className="text-[1.75rem] font-bold leading-[1.2] tracking-tight text-foreground sm:text-[2.25rem]">
              عن الكورس
            </h2>
            <p className="whitespace-pre-line text-[0.9375rem] leading-8 text-muted-foreground">{course.description}</p>
          </div>
        </Section>
      ) : null}

      <Section id="syllabus" labelledBy="syllabus-title" tone="cream" texture="dots">
        <SectionHeading
          id="syllabus-title"
          eyebrow={lessonCount ? `${formatNumber(modules.length)} وحدة · ${formatNumber(lessonCount)} درس` : "المنهج"}
          title="المنهج"
          lead={
            <>
              في وحدات مشتركة للكل، ووحدات خاصة بـ<strong className="font-semibold text-foreground">مسار التوظيف</strong> (تدريب ووظايف) وغيرها بـ
              <strong className="font-semibold text-foreground">مسار الفريلانس والبيزنس</strong> (عملاء ومشاريع) — لأن التواصل علشان وظيفة غير التواصل علشان تبيع خدمة.
            </>
          }
        />
        {modules.length === 0 ? (
          <NoteBox>المنهج التفصيلي هيتنشر قريبًا.</NoteBox>
        ) : (
          <ol className="space-y-3">
            {modules.map((m, mi) => (
              <li key={m.id} className="card-sheen rounded-xl border border-border bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span aria-hidden className={stepTileClass(mi)}>
                    {formatNumber(mi + 1)}
                  </span>
                  <h3 className="text-[0.9375rem] font-semibold text-foreground">
                    الوحدة {formatNumber(mi + 1)}: {m.title}
                  </h3>
                  <span className={`rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold ${TRACK_STYLES[m.track] ?? TRACK_STYLES.COMMON}`}>{TRACK_LABELS[m.track] ?? TRACK_LABELS.COMMON}</span>
                  {!m.published ? <span className={soonTag}>قريبًا</span> : null}
                  <span className="mr-auto text-xs text-muted-foreground tabular-nums">{formatNumber(m.lessons.length)} درس</span>
                </div>
                {m.description ? <p className="mt-2 text-sm leading-7 text-muted-foreground">{m.description}</p> : null}
                {m.lessons.length ? (
                  <ul className="mt-4 divide-y divide-border overflow-hidden rounded-lg border border-border">
                    {m.lessons.map((l) => (
                      <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-[#fafaf9] sm:px-4">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          {l.kind === "VIDEO" ? (
                            <PlayCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                          ) : (
                            <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                          )}
                          <span className={l.comingSoon ? "text-muted-foreground" : "text-foreground"}>{l.title}</span>
                          {l.durationMin ? (
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" aria-hidden />
                              {formatNumber(l.durationMin)} دقيقة
                            </span>
                          ) : null}
                        </div>
                        <div className="text-sm">
                          {l.comingSoon ? (
                            <span className={soonTag}>قريبًا</span>
                          ) : l.accessible ? (
                            <Link href={`/course/lessons/${l.id}`} className={textLink}>
                              {l.isFreePreview && !enrolled ? "معاينة مجانية" : "افتح الدرس"}
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Lock className="h-3 w-3" aria-hidden />
                              للمشتركين
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section labelledBy="instructor-title">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <h2 id="instructor-title" className="text-[1.75rem] font-bold leading-[1.2] tracking-tight text-foreground sm:text-[2.25rem]">
            المدرّب
          </h2>
          <div className="card-sheen flex items-start gap-4 rounded-xl border border-border bg-white p-5 sm:p-6">
            <HueDot hue="slate" icon={<UserRound />} size="lg" />
            {course.instructorName || course.instructorBio ? (
              <div>
                {course.instructorName ? <p className="text-lg font-semibold text-foreground">{course.instructorName}</p> : null}
                {course.instructorBio ? <p className="mt-1 whitespace-pre-line text-sm leading-7 text-muted-foreground">{course.instructorBio}</p> : null}
              </div>
            ) : (
              <p className="text-sm leading-7 text-muted-foreground">نبذة المدرّب هتتضاف قريبًا.</p>
            )}
          </div>
        </div>
      </Section>

      <FaqSection id="faq-title" title="أسئلة بصراحة" items={faq} />

      <CtaBand
        id="course-cta"
        title={enrolled ? "إنت مشترك بالفعل" : "جاهز تبدأ؟"}
        lead={
          enrolled
            ? "كمّل دروسك وتابع تقدمك من حسابك."
            : `السعر ${formatEgp(course.priceMinor)}. الطلب بيتعمل من حسابك والتفعيل بعد مراجعة التحويل.`
        }
      >
        <CtaLink href={ctaHref} variant="light">
          {enrolled ? "روح للكورس" : signedIn ? "اشترك من حسابك" : "اعمل حساب واشترك"}
        </CtaLink>
      </CtaBand>
    </PublicShell>
  )
}
