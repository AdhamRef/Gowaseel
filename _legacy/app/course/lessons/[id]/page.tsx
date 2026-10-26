import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, ArrowLeft, CheckSquare, Lock, PencilLine, PlayCircle, FileDown } from "lucide-react"
import { PublicShell, Container, CtaLink, HeroBackdrop, NoteBox, focusRing, textLink } from "@/components/public/sections"
import { HueDot, StatusPill } from "@/components/kit"
import { Markdown } from "@/components/app/markdown"
import { getLessonForUser } from "@/server/course/service"
import { getSessionUser } from "@/server/http"
import { isAppError } from "@/server/errors"
import { formatNumber } from "@/lib/client/format"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "درس | كورس «من المهارة للفرصة» — جوميكسو",
}

const TRACK_LABELS: Record<string, string> = {
  COMMON: "مشترك",
  EMPLOYMENT: "مسار التوظيف",
  FREELANCE_BUSINESS: "مسار الفريلانس والبيزنس",
}

function safeHttpsUrl(u: string | null | undefined): string | null {
  if (!u) return null
  try {
    const url = new URL(u)
    return url.protocol === "https:" ? url.toString() : null
  } catch {
    return null
  }
}

type LessonData = Awaited<ReturnType<typeof getLessonForUser>>

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let userId: string | null = null
  try {
    userId = (await getSessionUser())?.id ?? null
  } catch {
    userId = null
  }

  let data: LessonData | null = null
  let problem: "FORBIDDEN" | "NOT_FOUND" | "ERROR" | null = null
  try {
    data = await getLessonForUser(userId, id)
  } catch (e) {
    if (isAppError(e) && e.code === "FORBIDDEN") problem = "FORBIDDEN"
    else if (isAppError(e) && e.code === "NOT_FOUND") problem = "NOT_FOUND"
    else problem = "ERROR"
  }

  if (!data) {
    const signupHref = "/auth/signup?callbackUrl=/dashboard/course"
    return (
      <PublicShell>
        <div className="relative isolate overflow-hidden bg-cream">
        <HeroBackdrop />
        <Container className="py-16 sm:py-24">
          <div className="card-sheen mx-auto max-w-xl rounded-xl border border-border bg-white p-6 text-center sm:p-10">
            {problem === "FORBIDDEN" ? (
              <>
                <span className="inline-flex">
                  <HueDot hue="magenta" icon={<Lock />} size="lg" />
                </span>
                <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">الدرس ده للمشتركين في الكورس</h1>
                <p className="mt-2 leading-8 text-muted-foreground">
                  تقدر تشوف الدروس المجانية من صفحة الكورس، أو تشترك علشان تفتح كل الدروس المنشورة.
                </p>
                <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                  <CtaLink href={userId ? "/dashboard/course" : signupHref}>{userId ? "اشترك من حسابك" : "اعمل حساب واشترك"}</CtaLink>
                  <CtaLink href="/course" variant="outline">
                    ارجع لصفحة الكورس
                  </CtaLink>
                </div>
              </>
            ) : problem === "NOT_FOUND" ? (
              <>
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">الدرس ده مش موجود أو لسه مانزلش</h1>
                <p className="mt-2 leading-8 text-muted-foreground">ممكن يكون الرابط غلط أو الدرس لسه بيتجهّز.</p>
                <div className="mt-6">
                  <CtaLink href="/course">ارجع لصفحة الكورس</CtaLink>
                </div>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">مش قادرين نحمّل الدرس دلوقتي</h1>
                <p className="mt-2 leading-8 text-muted-foreground">جرّب تاني بعد شوية.</p>
                <div className="mt-6">
                  <CtaLink href="/course">ارجع لصفحة الكورس</CtaLink>
                </div>
              </>
            )}
          </div>
        </Container>
        </div>
      </PublicShell>
    )
  }

  const { lesson, enrolled, prev, next } = data
  const videoUrl = safeHttpsUrl(lesson.videoUrl)
  const templateUrl = safeHttpsUrl(lesson.templateUrl)
  const checklist = lesson.checklist ?? []

  return (
    <PublicShell>
      <div className="relative isolate overflow-hidden border-b border-border bg-cream">
        <HeroBackdrop />
        <Container className="py-12 sm:py-16">
          <div className="animate-fade-up mx-auto max-w-3xl">
            <nav aria-label="مسار الصفحة" className="text-[0.8125rem] text-muted-foreground">
              <Link href="/course" className={`hover:text-foreground hover:underline ${focusRing}`}>
                الكورس
              </Link>
              <span aria-hidden className="mx-1.5 text-[#d3d3cf]">
                /
              </span>
              <span>{lesson.moduleTitle}</span>
            </nav>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusPill label={TRACK_LABELS[lesson.track] ?? TRACK_LABELS.COMMON} tone="neutral" />
              {!enrolled ? <StatusPill label="معاينة مجانية" tone="success" /> : null}
              {lesson.durationMin ? <span className="text-xs text-muted-foreground">{formatNumber(lesson.durationMin)} دقيقة</span> : null}
            </div>
            <h1 className="mt-3 text-[2rem] font-bold leading-tight tracking-tight text-foreground sm:text-[2.75rem]">{lesson.title}</h1>
            {lesson.summary ? <p className="mt-3 text-[1.0625rem] leading-8 text-muted-foreground">{lesson.summary}</p> : null}
          </div>
        </Container>
      </div>
      <Container className="py-12 sm:py-16">
        <article className="mx-auto max-w-3xl">

          {videoUrl ? (
            <p className="mt-6">
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 ${textLink}`}
              >
                <PlayCircle className="h-5 w-5" aria-hidden />
                شوف فيديو الدرس (بيفتح في صفحة جديدة)
              </a>
            </p>
          ) : null}

          {lesson.body ? (
            <div className="mt-6">
              <Markdown source={lesson.body} />
            </div>
          ) : (
            <div className="mt-6">
              <NoteBox>محتوى الدرس المكتوب هيتضاف قريبًا.</NoteBox>
            </div>
          )}

          {lesson.exercise ? (
            <section aria-labelledby="exercise-title" className="card-sheen mt-8 overflow-hidden rounded-xl border border-border bg-white">
              <h2 id="exercise-title" className="flex items-center gap-2 border-b border-border px-5 py-3 text-[0.9375rem] font-semibold text-foreground">
                <HueDot hue="violet" icon={<PencilLine />} size="sm" />
                التمرين
              </h2>
              <div className="p-5">
                <Markdown source={lesson.exercise} />
              </div>
            </section>
          ) : null}

          {checklist.length ? (
            <section aria-labelledby="checklist-title" className="card-sheen mt-8 overflow-hidden rounded-xl border border-border bg-white">
              <h2 id="checklist-title" className="flex items-center gap-2 border-b border-border px-5 py-3 text-[0.9375rem] font-semibold text-foreground">
                <HueDot hue="emerald" icon={<CheckSquare />} size="sm" />
                قائمة مراجعة
              </h2>
              <ul className="divide-y divide-border">
                {checklist.map((item, i) => (
                  <li key={i} className="flex items-start gap-3 px-5 py-2.5 text-sm leading-7 text-foreground">
                    <span aria-hidden className="mt-1.5 h-4 w-4 shrink-0 rounded-[0.25rem] border border-input bg-white" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {!enrolled ? <p className="border-t border-border px-5 py-2.5 text-xs text-muted-foreground">تتبّع التقدم وتعليم البنود متاح للمشتركين من حسابهم.</p> : null}
            </section>
          ) : null}

          {templateUrl ? (
            <p className="mt-6">
              <a
                href={templateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 ${textLink}`}
              >
                <FileDown className="h-5 w-5" aria-hidden />
                حمّل القالب المرفق (بيفتح في صفحة جديدة)
              </a>
            </p>
          ) : null}

          <nav aria-label="التنقل بين الدروس" className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:justify-between">
            {prev ? (
              <Link href={`/course/lessons/${prev.id}`} className={`inline-flex items-center gap-2 text-sm font-semibold text-foreground hover:underline ${focusRing}`}>
                <ArrowRight className="h-4 w-4" aria-hidden />
                السابق: {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link href={`/course/lessons/${next.id}`} className={`inline-flex items-center gap-2 text-sm font-semibold text-foreground hover:underline ${focusRing}`}>
                التالي: {next.title}
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
            ) : null}
          </nav>

          {!enrolled ? (
            <div className="surface-ink relative isolate mt-12 overflow-hidden rounded-xl p-6 text-center sm:p-10">
              <div aria-hidden className="bg-grid-lines-dark mask-radial pointer-events-none absolute inset-0 -z-10" />
              <div>
                <p className="text-xl font-bold text-white sm:text-2xl">عجبك الدرس؟</p>
                <p className="mt-2 text-sm leading-7 text-white/65">اشترك في الكورس علشان تفتح باقي الدروس المنشورة وتتابع تقدمك.</p>
                <div className="mt-5">
                  <CtaLink href={userId ? "/dashboard/course" : "/auth/signup?callbackUrl=/dashboard/course"} variant="light">{userId ? "اشترك من حسابك" : "اعمل حساب واشترك"}</CtaLink>
                </div>
              </div>
            </div>
          ) : null}
        </article>
      </Container>
    </PublicShell>
  )
}
