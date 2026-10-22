"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import { ArrowLeft, Check, ChevronLeft, Clock, GraduationCap, Lock } from "lucide-react"
import { api, fetcher, newIdempotencyKey } from "@/lib/client/api"
import { formatEgp, formatNumber } from "@/lib/client/format"
import { Backdrop, Callout, ErrorState, HueDot, LoadingRows, Page, Panel, ProgressBar, StatusPill, cardBase, focusRing } from "@/components/kit"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { errorMessage } from "@/components/dashboard-app/shared"
import type { CourseLessonSummary, CourseOverview } from "@/components/dashboard-app/course-types"

/** The course journey (same stages as the public course page). */
const JOURNEY = ["المهارة", "التموضع", "الاكتشاف", "البحث", "التواصل", "المحادثة", "العرض", "المتابعة", "الفرصة"]

const TRACK_AR: Record<string, string> = {
  COMMON: "أساسيات مشتركة",
  EMPLOYMENT: "مسار التوظيف",
  FREELANCE_BUSINESS: "مسار الفريلانس والبيزنس",
}

export default function CoursePage() {
  const router = useRouter()
  const { data, error, mutate } = useSWR<CourseOverview>("/api/course", fetcher)
  const [buying, setBuying] = useState(false)
  const key = useRef<string | null>(null)

  async function subscribe(slug: string) {
    if (buying) return
    key.current ??= newIdempotencyKey()
    setBuying(true)
    try {
      const res = await api<{ order: { id: string } }>("/api/checkout", { body: { kind: "COURSE", courseSlug: slug }, idempotencyKey: key.current })
      router.push(`/dashboard/billing/${res.order.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      setBuying(false)
    }
  }

  if (error)
    return (
      <Page>
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      </Page>
    )
  if (!data)
    return (
      <Page>
        <LoadingRows rows={6} />
      </Page>
    )
  const { course, enrolled, progress, modules } = data
  const pct = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0
  const allLessons = modules.flatMap((m) => m.lessons)
  const resume = allLessons.find((l) => l.accessible && !l.comingSoon && !l.completed) ?? null
  const preview = !enrolled ? allLessons.find((l) => l.accessible && !l.comingSoon) ?? null : null
  const lessonNo = new Map(allLessons.map((l, i) => [l.id, i + 1]))

  return (
    <Page backdrop={false}>
      {/* Course header card: light grid + glow backdrop */}
      <section aria-labelledby="course-title" className={cn(cardBase, "card-sheen relative isolate overflow-hidden p-5 sm:p-6")}>
        <Backdrop />
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 gap-4">
            <span className="h-fit shrink-0 rounded-[0.75rem] bg-white p-1 shadow-[0_1px_2px_rgba(24,24,27,0.06),0_0_0_1px_rgba(24,24,27,0.06)]">
              <HueDot hue="violet" icon={<GraduationCap aria-hidden />} size="lg" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">الكورس</p>
              <h1 id="course-title" className="mt-0.5 text-[1.375rem] font-semibold leading-tight tracking-tight text-foreground">
                {course.title}
              </h1>
              {course.subtitle ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">{course.subtitle}</p> : null}
              <p className="mt-2 text-xs text-muted-foreground">
                {formatNumber(modules.length)} وحدة · {formatNumber(progress.total || allLessons.length)} درس
                {course.instructorName ? ` · مع ${course.instructorName}` : ""}
              </p>
            </div>
          </div>

          <div className="w-full shrink-0 md:w-[16.25rem]">
            {enrolled ? (
              <>
                <div className="mb-2 flex items-baseline justify-between text-[0.8125rem]">
                  <span className="text-foreground">
                    خلصت {formatNumber(progress.completed)} من {formatNumber(progress.total)}
                  </span>
                  <span className="font-medium text-foreground tabular-nums">{formatNumber(pct)}%</span>
                </div>
                <ProgressBar value={pct} label="تقدمك في الكورس" tone="emerald" />
                {resume ? (
                  <Button asChild className="mt-4 w-full">
                    <Link href={`/dashboard/course/lessons/${resume.id}`}>
                      {progress.completed ? "كمّل من حيث وقفت" : "ابدأ أول درس"} <ArrowLeft aria-hidden />
                    </Link>
                  </Button>
                ) : null}
              </>
            ) : (
              <>
                <p className="text-2xl font-semibold leading-none tracking-tight text-foreground tabular-nums">{formatEgp(course.priceMinor)}</p>
                {course.includedCredits > 0 ? <p className="mt-1.5 text-xs text-muted-foreground">بيشمل {formatNumber(course.includedCredits)} كريدت تجريبي بعد التفعيل</p> : null}
                {course.checkoutEnabled ? (
                  <>
                    <Button className="mt-4 w-full" size="lg" onClick={() => subscribe(course.slug)} disabled={buying}>
                      {buying ? "بنجهز الطلب..." : "اشترك"}
                    </Button>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">الدفع بفودافون كاش، والتفعيل بعد المراجعة اليدوية للتحويل — مش فوري.</p>
                  </>
                ) : (
                  <div className="mt-4">
                    <Callout tone="warning">
                      الاشتراك متوقف مؤقتًا —{" "}
                      <Link href="/contact" className="font-semibold underline">
                        تواصل معانا
                      </Link>
                      .
                    </Callout>
                  </div>
                )}
                {preview ? (
                  <Link href={`/dashboard/course/lessons/${preview.id}`} className={cn("mt-3 inline-flex rounded-sm text-[0.8125rem] font-medium text-foreground hover:underline", focusRing)}>
                    جرّب درس مجاني
                  </Link>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0 space-y-6">
          {modules.map((m, mi) => {
            const done = m.lessons.filter((l) => l.completed).length
            return (
              <section key={m.id} aria-labelledby={`mod-${m.id}`} className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">الوحدة {formatNumber(mi + 1)}</p>
                    <h2 id={`mod-${m.id}`} className="text-[0.9375rem] font-semibold text-foreground">
                      {m.title}
                    </h2>
                    {m.description ? <p className="mt-0.5 text-[0.8125rem] leading-6 text-muted-foreground">{m.description}</p> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {m.track ? <StatusPill label={TRACK_AR[m.track] ?? m.track} tone="neutral" /> : null}
                    {enrolled && m.lessons.length ? (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatNumber(done)}/{formatNumber(m.lessons.length)}
                      </span>
                    ) : null}
                  </div>
                </div>
                <ol className={cn(cardBase, "card-sheen divide-y divide-border overflow-hidden")}>
                  {m.lessons.map((l) => (
                    <LessonRow key={l.id} lesson={l} n={lessonNo.get(l.id) ?? 0} enrolled={enrolled} />
                  ))}
                </ol>
              </section>
            )
          })}
        </div>

        <aside className="space-y-5">
          {course.description ? (
            <Panel title="عن الكورس" className="card-sheen">
              <p className="whitespace-pre-line text-[0.8125rem] leading-6 text-muted-foreground">{course.description}</p>
            </Panel>
          ) : null}
          {course.instructorName ? (
            <Panel title="المدرّب" className="card-sheen">
              <p className="text-sm font-medium text-foreground">{course.instructorName}</p>
              {course.instructorBio ? <p className="mt-1 whitespace-pre-line text-[0.8125rem] leading-6 text-muted-foreground">{course.instructorBio}</p> : null}
            </Panel>
          ) : null}
          <Panel title="رحلة الكورس" className="card-sheen relative isolate overflow-hidden">
            <div aria-hidden className="bg-dots mask-radial pointer-events-none absolute -bottom-8 -end-8 -z-10 h-36 w-44 opacity-70" />
            <ol aria-label="مراحل الكورس" className="flex flex-wrap gap-1.5">
              {JOURNEY.map((step, i) => (
                <li
                  key={step}
                  className={cn(
                    "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs font-medium",
                    i === JOURNEY.length - 1 ? "border-foreground bg-foreground text-white" : "border-border bg-white text-foreground/80",
                  )}
                >
                  <span className={cn("text-[0.625rem] tabular-nums", i === JOURNEY.length - 1 ? "text-white/60" : "text-[#9b9b96]")}>{formatNumber(i + 1)}</span>
                  {step}
                </li>
              ))}
            </ol>
          </Panel>
          <p className="px-1 text-xs leading-5 text-muted-foreground">الكورس بيعلّمك طريقة شغل — مش بيضمن وظيفة أو عملاء.</p>
        </aside>
      </div>
    </Page>
  )
}

function LessonRow({ lesson: l, n, enrolled }: { lesson: CourseLessonSummary; n: number; enrolled: boolean }) {
  const open = l.accessible && !l.comingSoon
  const status = l.comingSoon ? (
    <StatusPill label="قريبًا" tone="neutral" />
  ) : !l.accessible ? (
    <StatusPill label={<><Lock className="h-3 w-3" aria-hidden /> للمشتركين</>} tone="neutral" />
  ) : l.completed ? (
    <StatusPill label="خلصته" tone="success" />
  ) : l.isFreePreview && !enrolled ? (
    <StatusPill label="معاينة مجانية" tone="info" />
  ) : null

  const body = (
    <div className="flex items-center gap-3 px-4 py-3">
      <span
        aria-hidden
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
          l.completed ? "bg-emerald-500 text-white" : open ? "border border-input bg-white text-foreground" : "bg-[#f1f1ef] text-[#9b9b96]",
        )}
      >
        {l.completed ? <Check className="h-3.5 w-3.5" /> : l.comingSoon ? <Clock className="h-3.5 w-3.5" /> : formatNumber(n)}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[0.8125rem] font-medium", open ? "text-foreground" : "text-muted-foreground")}>
          {l.title}
          {l.completed ? <span className="sr-only"> (خلصته)</span> : null}
        </p>
        {l.summary ? <p className="mt-0.5 line-clamp-1 text-xs leading-5 text-muted-foreground">{l.summary}</p> : null}
      </div>
      {l.durationMin ? <span className="hidden shrink-0 whitespace-nowrap text-xs text-muted-foreground tabular-nums sm:inline">{formatNumber(l.durationMin)} دقيقة</span> : null}
      {status ? <span className="shrink-0">{status}</span> : null}
      {open ? <ChevronLeft className="h-4 w-4 shrink-0 text-[#bcbcb7]" aria-hidden /> : null}
    </div>
  )
  return (
    <li>
      {open ? (
        <Link href={`/dashboard/course/lessons/${l.id}`} className={cn("block transition-colors hover:bg-[#fafaf9]", focusRing)}>
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  )
}
