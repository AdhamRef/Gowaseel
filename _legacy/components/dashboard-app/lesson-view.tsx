"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { toast } from "sonner"
import { BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, ExternalLink, FileDown, Lock } from "lucide-react"
import { api, fetcher } from "@/lib/client/api"
import { formatNumber } from "@/lib/client/format"
import { Callout, ErrorState, HueDot, LoadingRows, Page, PageHeader, Panel, ProgressBar, focusRing } from "@/components/kit"
import { Markdown } from "@/components/app/markdown"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { errorMessage } from "./shared"
import type { CourseOverview, LessonResponse } from "./course-types"

function httpsUrl(u: string | null): URL | null {
  if (!u) return null
  try {
    const url = new URL(u)
    return url.protocol === "https:" ? url : null
  } catch {
    return null
  }
}

/** Convert common video page URLs to privacy-friendly embed URLs; otherwise null. */
function embedUrl(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, "")
  if (host === "youtube.com" || host === "m.youtube.com") {
    const v = url.searchParams.get("v")
    return v ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}` : null
  }
  if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(url.pathname.slice(1))}`
  if (host === "vimeo.com" && /^\/\d+/.test(url.pathname)) return `https://player.vimeo.com/video/${url.pathname.split("/")[1]}`
  return null
}

function Video({ src, title }: { src: string | null; title: string }) {
  const url = httpsUrl(src)
  if (!url) return null
  const embed = embedUrl(url)
  if (embed)
    return (
      <div className="aspect-video overflow-hidden rounded-lg border border-border bg-black">
        <iframe
          src={embed}
          title={`فيديو: ${title}`}
          className="h-full w-full"
          allow="accelerometer; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    )
  if (/\.(mp4|webm|ogg)$/i.test(url.pathname))
    return (
      <video controls preload="metadata" className="w-full rounded-lg border border-border" aria-label={`فيديو: ${title}`}>
        <source src={url.toString()} />
      </video>
    )
  return (
    <a href={url.toString()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-foreground hover:underline">
      <ExternalLink className="h-4 w-4" aria-hidden /> افتح الفيديو
    </a>
  )
}

export function LessonView({ id }: { id: string }) {
  const { data, error, mutate } = useSWR<LessonResponse>(`/api/course/lessons/${id}`, fetcher)
  // Same key as the course page: powers the lesson nav column (and its ticks).
  const course = useSWR<CourseOverview>("/api/course", fetcher)
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [completed, setCompleted] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!data) return
    setChecks((data.progress?.checklistState as Record<string, boolean> | null) ?? {})
    setCompleted(!!data.progress?.completedAt)
  }, [data])

  if (error)
    return (
      <Page className="max-w-[45rem]">
        <PageHeader icon={<BookOpen />} hue="violet" title="الدرس" back={{ href: "/dashboard/course", label: "الكورس" }} />
        <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
      </Page>
    )
  if (!data)
    return (
      <Page>
        <div className="grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="hidden lg:block">
            <LoadingRows rows={6} />
          </div>
          <div className="max-w-[45rem]">
            <LoadingRows rows={8} />
          </div>
        </div>
      </Page>
    )
  const { lesson, enrolled, prev, next } = data
  const template = httpsUrl(lesson.templateUrl)

  async function save(body: { completed?: boolean; checklistState?: Record<string, boolean> }) {
    if (!enrolled) return
    setSaving(true)
    try {
      await api(`/api/course/lessons/${id}/progress`, { body })
      if (body.completed !== undefined) course.mutate()
    } catch (e) {
      toast.error(errorMessage(e))
      mutate()
    } finally {
      setSaving(false)
    }
  }

  function toggleCheck(i: number, v: boolean) {
    const nextState = { ...checks, [String(i)]: v }
    setChecks(nextState)
    void save({ checklistState: nextState })
  }

  async function toggleComplete() {
    const v = !completed
    setCompleted(v)
    await save({ completed: v })
    toast.success(v ? "برافو! الدرس اتعلّم إنه خلص" : "اتشالت علامة الإنهاء")
  }

  const checkedCount = lesson.checklist.filter((_, i) => checks[String(i)]).length

  return (
    <Page>
      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
        {/* Lesson nav: sticky column on desktop, collapsible on mobile */}
        <aside className="min-w-0">
          {course.data ? (
            <>
              <details className="card-sheen group rounded-xl border border-border bg-white lg:hidden">
                <summary className={cn("flex h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-[0.8125rem] font-medium text-foreground [&::-webkit-details-marker]:hidden", focusRing)}>
                  كل الدروس
                  <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <div className="border-t border-border p-2">
                  <LessonNav course={course.data} currentId={id} />
                </div>
              </details>
              <div className="hidden lg:sticky lg:top-8 lg:block">
                <LessonNav course={course.data} currentId={id} withHeader />
              </div>
            </>
          ) : course.error ? null : (
            <div className="hidden lg:block">
              <LoadingRows rows={6} />
            </div>
          )}
        </aside>

        <article className="min-w-0 max-w-[45rem] space-y-6">
          <PageHeader
            icon={<BookOpen />}
            hue="violet"
            back={{ href: "/dashboard/course", label: "الكورس" }}
            eyebrow={lesson.moduleTitle}
            title={lesson.title}
            description={
              lesson.summary || lesson.durationMin ? (
                <>
                  {lesson.summary}
                  {lesson.durationMin ? `${lesson.summary ? " · " : ""}${formatNumber(lesson.durationMin)} دقيقة` : ""}
                </>
              ) : undefined
            }
          />
          {!enrolled ? (
            <Callout tone="info">
              ده درس معاينة مجانية.{" "}
              <Link href="/dashboard/course" className="font-semibold underline">
                اشترك في الكورس
              </Link>{" "}
              عشان تفتح كل الدروس ونحفظ تقدمك.
            </Callout>
          ) : null}

          <Video src={lesson.videoUrl} title={lesson.title} />

          {lesson.body ? (
            <div className="text-[0.9375rem] leading-7">
              <Markdown source={lesson.body} />
            </div>
          ) : null}

          {template ? (
            <div className="card-sheen flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white p-4">
              <div className="flex items-center gap-3">
                <HueDot hue="teal" icon={<FileDown aria-hidden />} />
                <div>
                  <p className="text-sm font-semibold text-foreground">قالب الدرس</p>
                  <p className="text-xs text-muted-foreground">بيفتح في صفحة جديدة</p>
                </div>
              </div>
              <Button asChild variant="outline">
                <a href={template.toString()} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden /> افتح / نزّل القالب
                </a>
              </Button>
            </div>
          ) : null}

          {lesson.exercise ? (
            <Panel title="التمرين" bodyClassName="p-5 sm:p-6" className="card-sheen">
              <Markdown source={lesson.exercise} />
            </Panel>
          ) : null}

          {lesson.checklist.length ? (
            <Panel
              className="card-sheen"
              title="قائمة المراجعة"
              description={!enrolled ? "حفظ القائمة متاح للمشتركين بس." : undefined}
              actions={
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatNumber(checkedCount)}/{formatNumber(lesson.checklist.length)}
                </span>
              }
            >
              <ul className="space-y-2.5">
                {lesson.checklist.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Checkbox
                      id={`chk-${i}`}
                      className="mt-0.5"
                      checked={!!checks[String(i)]}
                      disabled={!enrolled}
                      onCheckedChange={(v) => toggleCheck(i, v === true)}
                    />
                    <Label htmlFor={`chk-${i}`} className="text-[0.8125rem] font-normal leading-6 text-foreground">
                      {item}
                    </Label>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {enrolled ? (
            <div className="relative isolate flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-xl border border-border bg-[#fafaf9] px-4 py-3">
              <div aria-hidden className="bg-dots mask-radial pointer-events-none absolute inset-0 -z-10 opacity-60" />
              <p className="text-[0.8125rem] text-muted-foreground">{completed ? "علّمت الدرس ده إنه خلص." : "خلصت الدرس؟ علّمه عشان نحسب تقدمك."}</p>
              <Button variant={completed ? "outline" : "default"} onClick={toggleComplete} disabled={saving} aria-pressed={completed}>
                {completed ? "✓ خلصت الدرس (اضغط للتراجع)" : "خلصت الدرس"}
              </Button>
            </div>
          ) : null}

          <nav aria-label="الدروس" className="grid gap-2 border-t border-border pt-4 sm:grid-cols-2">
            {prev ? (
              <Link href={`/dashboard/course/lessons/${prev.id}`} className={cn("card-sheen hover-gradient group flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2.5", focusRing)}>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">الدرس اللي فات</span>
                  <span className="block truncate text-[0.8125rem] font-medium text-foreground group-hover:underline">{prev.title}</span>
                </span>
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
            {next ? (
              <Link href={`/dashboard/course/lessons/${next.id}`} className={cn("card-sheen hover-gradient group flex items-center justify-end gap-2 rounded-lg border border-border bg-white px-3 py-2.5 text-end", focusRing)}>
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">الدرس الجاي</span>
                  <span className="block truncate text-[0.8125rem] font-medium text-foreground group-hover:underline">{next.title}</span>
                </span>
                <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            ) : null}
          </nav>
        </article>
      </div>
    </Page>
  )
}

/** Course outline for the lesson page: modules → numbered lessons with status. */
function LessonNav({ course, currentId, withHeader = false }: { course: CourseOverview; currentId: string; withHeader?: boolean }) {
  const { progress, modules, enrolled } = course
  const pct = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0
  const numbers = new Map(modules.flatMap((m) => m.lessons).map((l, i) => [l.id, i + 1]))
  return (
    <nav aria-label="دروس الكورس" className="space-y-4">
      {withHeader ? (
        <div className="px-2">
          <Link href="/dashboard/course" className={cn("rounded-sm text-[0.8125rem] font-semibold text-foreground hover:underline", focusRing)}>
            {course.course.title}
          </Link>
          {enrolled ? (
            <div className="mt-2">
              <ProgressBar value={pct} label="تقدمك في الكورس" tone="emerald" />
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                خلصت {formatNumber(progress.completed)} من {formatNumber(progress.total)}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
      {modules.map((m) => (
        <div key={m.id}>
          <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">{m.title}</p>
          <ul className="space-y-0.5">
            {m.lessons.map((l) => {
              const current = l.id === currentId
              const open = l.accessible && !l.comingSoon
              const marker = (
                <span
                  aria-hidden
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.625rem] font-semibold tabular-nums",
                    l.completed ? "bg-emerald-500 text-white" : current ? "bg-foreground text-white" : "border border-input bg-white text-muted-foreground",
                  )}
                >
                  {l.completed ? <Check className="h-3 w-3" /> : formatNumber(numbers.get(l.id) ?? 0)}
                </span>
              )
              const cls = "flex min-h-8 items-center gap-2 rounded-md px-2 py-1.5 text-[0.8125rem] leading-5"
              return (
                <li key={l.id}>
                  {open ? (
                    <Link
                      href={`/dashboard/course/lessons/${l.id}`}
                      aria-current={current ? "page" : undefined}
                      className={cn(cls, focusRing, current ? "bg-white font-medium text-foreground shadow-[0_1px_2px_rgba(24,24,27,0.06),0_0_0_1px_rgba(24,24,27,0.07)]" : "text-foreground/80 hover:bg-[#f5f5f3] hover:text-foreground")}
                    >
                      {marker}
                      <span className="min-w-0 flex-1">{l.title}</span>
                    </Link>
                  ) : (
                    <span className={cn(cls, "text-[#9b9b96]")}>
                      {marker}
                      <span className="min-w-0 flex-1">{l.title}</span>
                      {l.comingSoon ? <Clock className="h-3.5 w-3.5 shrink-0" aria-label="قريبًا" /> : <Lock className="h-3.5 w-3.5 shrink-0" aria-label="للمشتركين" />}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
